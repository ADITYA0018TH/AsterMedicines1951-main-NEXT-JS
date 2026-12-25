/**
 * Reads a label image's printed size from its own file: pixel size divided by
 * the resolution that design and prepress software stores in the file (PNG
 * pHYs, JPEG JFIF or EXIF). Files saved at a screen resolution (under 150 dpi)
 * say nothing about print size, so they are ignored.
 */

export interface PrintSize {
  widthMm: number;
  heightMm: number;
  dpi: number;
}

const minimumPrintDpi = 150;

function pngSize(bytes: DataView): { width: number; height: number; dpiX: number; dpiY: number } | null {
  if (bytes.getUint32(0) !== 0x89504e47) return null;
  const width = bytes.getUint32(16);
  const height = bytes.getUint32(20);
  let offset = 8;
  while (offset + 12 <= bytes.byteLength) {
    const length = bytes.getUint32(offset);
    const type = bytes.getUint32(offset + 4);
    if (type === 0x70485973 && length >= 9) { // pHYs
      const unit = bytes.getUint8(offset + 16);
      if (unit !== 1) return null; // aspect ratio only
      return { width, height, dpiX: bytes.getUint32(offset + 8) * 0.0254, dpiY: bytes.getUint32(offset + 12) * 0.0254 };
    }
    if (type === 0x49444154 || type === 0x49454e44) return null; // IDAT or IEND: pHYs must come before
    offset += 12 + length;
  }
  return null;
}

function exifDpi(bytes: DataView, start: number) {
  const little = bytes.getUint16(start) === 0x4949;
  const u16 = (at: number) => bytes.getUint16(start + at, little);
  const u32 = (at: number) => bytes.getUint32(start + at, little);
  const ifd = u32(4);
  const entries = u16(ifd);
  let x = 0;
  let y = 0;
  let unit = 2;
  for (let i = 0; i < entries; i++) {
    const entry = ifd + 2 + i * 12;
    const tag = u16(entry);
    const rational = () => {
      const at = u32(entry + 8);
      const denominator = u32(at + 4);
      return denominator ? u32(at) / denominator : 0;
    };
    if (tag === 0x011a) x = rational();
    else if (tag === 0x011b) y = rational();
    else if (tag === 0x0128) unit = u16(entry + 8);
  }
  if (!x) return null;
  const scale = unit === 3 ? 2.54 : unit === 2 ? 1 : 0;
  return scale ? { dpiX: x * scale, dpiY: (y || x) * scale } : null;
}

function jpegSize(bytes: DataView): { width: number; height: number; dpiX: number; dpiY: number } | null {
  if (bytes.getUint16(0) !== 0xffd8) return null;
  let offset = 2;
  let dpi: { dpiX: number; dpiY: number } | null = null;
  while (offset + 4 <= bytes.byteLength) {
    if (bytes.getUint8(offset) !== 0xff) return null;
    const marker = bytes.getUint8(offset + 1);
    const length = bytes.getUint16(offset + 2);
    const data = offset + 4;
    if (marker === 0xe0 && bytes.getUint32(data) === 0x4a464946) { // JFIF
      const units = bytes.getUint8(data + 7);
      const scale = units === 1 ? 1 : units === 2 ? 2.54 : 0;
      if (scale && !dpi) dpi = { dpiX: bytes.getUint16(data + 8) * scale, dpiY: bytes.getUint16(data + 10) * scale };
    } else if (marker === 0xe1 && bytes.getUint32(data) === 0x45786966) { // Exif
      dpi = exifDpi(bytes, data + 6) ?? dpi;
    } else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      // Start of frame: the image size.
      const height = bytes.getUint16(data + 1);
      const width = bytes.getUint16(data + 3);
      return dpi ? { width, height, ...dpi } : null;
    }
    offset = data + length - 2;
  }
  return null;
}

/** The printed size stored in an image file, or null if the file doesn't say. */
export function readPrintSize(buffer: ArrayBuffer): PrintSize | null {
  try {
    const bytes = new DataView(buffer);
    const found = pngSize(bytes) ?? jpegSize(bytes);
    if (!found || found.dpiX < minimumPrintDpi || found.dpiY < minimumPrintDpi) return null;
    const round = (value: number) => Math.round(value * 10) / 10;
    return {
      widthMm: round((found.width / found.dpiX) * 25.4),
      heightMm: round((found.height / found.dpiY) * 25.4),
      dpi: Math.round(found.dpiX),
    };
  } catch {
    return null;
  }
}

/** Fetches the original label file (without any delivery transform) and reads its printed size. */
export async function fetchPrintSize(url: string): Promise<PrintSize | null> {
  const response = await fetch(url, { mode: "cors" });
  if (!response.ok) return null;
  return readPrintSize(await response.arrayBuffer());
}
