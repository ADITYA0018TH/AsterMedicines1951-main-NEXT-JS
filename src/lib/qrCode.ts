import QRCode from "qrcode";
import { LOGO_BASE64 } from "./logoBase64";

export const DEFAULT_QR_LOGO = LOGO_BASE64;

export interface BrandedQrOptions {
  /** Center image URL, data URI, File, or Blob. Defaults to Aster Medicines company logo. Pass null to omit. */
  centerImage?: string | File | Blob | null;
  /** Output PNG size in pixels (default: 1024). */
  size?: number;
  /** QR quiet-zone padding in modules (default: 3). */
  margin?: number;
  /** Fraction of QR area / width reserved for center picture (default: 0.36 for wide marks, capped cleanly at 0.28 height). */
  logoRatio?: number;
  /** Foreground QR module color (default: "#11254C"). */
  fgColor?: string;
  /** Background color (default: "#FFFFFF"). */
  bgColor?: string;
  /** Render slightly rounded QR data modules (default: true). */
  roundedModules?: boolean;
}

/** Finds non-transparent pixel bounds of an image so transparent PNG margins don't shrink the center logo. */
function getTrimmedBounds(image: HTMLImageElement): {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
} {
  const natW = image.naturalWidth || image.width || 1;
  const natH = image.naturalHeight || image.height || 1;
  const fallback = { sx: 0, sy: 0, sw: natW, sh: natH };

  try {
    const tmp = document.createElement("canvas");
    tmp.width = natW;
    tmp.height = natH;
    const tctx = tmp.getContext("2d");
    if (!tctx) return fallback;
    tctx.drawImage(image, 0, 0, natW, natH);
    const { data } = tctx.getImageData(0, 0, natW, natH);

    let minX = natW;
    let minY = natH;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < natH; y++) {
      for (let x = 0; x < natW; x++) {
        if (data[(y * natW + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return fallback;
    return { sx: minX, sy: minY, sw: maxX - minX + 1, sh: maxY - minY + 1 };
  } catch {
    return fallback;
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function isFinderPatternModule(row: number, col: number, count: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= count - 7;
  const inBottomLeft = row >= count - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

async function loadCenterImage(source: string | File | Blob): Promise<{
  image: HTMLImageElement;
  cleanup: () => void;
}> {
  let objectUrl: string | null = null;
  let src: string;

  if (typeof source === "string") {
    src = source;
  } else {
    objectUrl = URL.createObjectURL(source);
    src = objectUrl;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () =>
      resolve({
        image: img,
        cleanup: () => {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
        },
      });
    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not load the center QR image."));
    };
    img.src = src;
  });
}

/**
 * Generates a high-error-correction (Level H) PNG Data URL QR code for any link
 * with an optional picture placed in the center (defaults to the Aster Medicines logo).
 */
export async function generateQrCodeDataUrl(
  link: string,
  options: BrandedQrOptions = {}
): Promise<string> {
  const trimmed = link.trim();
  if (!trimmed) {
    throw new Error("A link or text value is required to generate a QR code.");
  }
  if (typeof document === "undefined") {
    throw new Error("generateQrCodeDataUrl must be called in a browser environment.");
  }

  const size = options.size ?? 1024;
  const margin = options.margin ?? 3;
  const maxLogoRatio = Math.min(0.42, Math.max(0.18, options.logoRatio ?? 0.36));
  const fgColor = options.fgColor ?? "#11254C";
  const bgColor = options.bgColor ?? "#FFFFFF";
  const roundedModules = options.roundedModules ?? true;

  const qr = QRCode.create(trimmed, { errorCorrectionLevel: "H" });
  const moduleCount = qr.modules.size;
  const moduleData = qr.modules.data;
  const totalModules = moduleCount + margin * 2;
  const cellSize = size / totalModules;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context.");
  }

  // Paint solid background + quiet zone
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, size, size);

  // Draw crisp QR modules
  ctx.fillStyle = fgColor;
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (!moduleData[row * moduleCount + col]) continue;

      const x = (margin + col) * cellSize;
      const y = (margin + row) * cellSize;
      const drawSize = cellSize + 0.35; // Avoid hairline gaps at subpixel boundaries

      if (roundedModules && !isFinderPatternModule(row, col, moduleCount)) {
        drawRoundedRectPath(ctx, x + cellSize * 0.06, y + cellSize * 0.06, cellSize * 0.88, cellSize * 0.88, cellSize * 0.28);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, drawSize, drawSize);
      }
    }
  }

  // Center image (defaults to Aster Medicines company logo unless explicitly null/"")
  const centerSource =
    options.centerImage === undefined ? DEFAULT_QR_LOGO : options.centerImage;

  if (centerSource) {
    const { image, cleanup } = await loadCenterImage(centerSource);
    try {
      const qrInnerPx = moduleCount * cellSize;
      const bounds = getTrimmedBounds(image);
      const aspect = bounds.sw / bounds.sh;

      // Wide logos span up to maxLogoRatio (36% width), while height stays <= 27%
      // and total plate area stays <= ~11% (well within Level-H 30% error recovery).
      const maxSpanW = qrInnerPx * maxLogoRatio;
      const maxSpanH = qrInnerPx * Math.min(0.27, maxLogoRatio * 0.78);
      const maxArea = qrInnerPx * qrInnerPx * 0.115;

      let drawW = maxSpanW;
      let drawH = drawW / aspect;
      if (drawH > maxSpanH) {
        drawH = maxSpanH;
        drawW = drawH * aspect;
      }

      const padX = Math.max(size * 0.014, drawW * 0.075);
      const padY = Math.max(size * 0.014, drawH * 0.1);
      let plateW = drawW + padX * 2;
      let plateH = drawH + padY * 2;

      if (plateW * plateH > maxArea) {
        const shrink = Math.sqrt(maxArea / (plateW * plateH));
        drawW *= shrink;
        drawH *= shrink;
        plateW = drawW + padX * 2 * shrink;
        plateH = drawH + padY * 2 * shrink;
      }

      const plateX = (size - plateW) / 2;
      const plateY = (size - plateH) / 2;

      ctx.save();
      drawRoundedRectPath(ctx, plateX, plateY, plateW, plateH, Math.min(plateW, plateH) * 0.18);
      ctx.fillStyle = bgColor;
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.004);
      ctx.strokeStyle = "#DCE3EF";
      ctx.stroke();

      const imgX = (size - drawW) / 2;
      const imgY = (size - drawH) / 2;
      ctx.drawImage(
        image,
        bounds.sx,
        bounds.sy,
        bounds.sw,
        bounds.sh,
        imgX,
        imgY,
        drawW,
        drawH
      );
      ctx.restore();
    } finally {
      cleanup();
    }
  }

  return canvas.toDataURL("image/png");
}

/**
 * Generates and downloads a branded QR code PNG for any link.
 */
export async function downloadQrCode(
  link: string,
  filename = "aster-qr-code.png",
  options: BrandedQrOptions = {}
): Promise<string> {
  const dataUrl = await generateQrCodeDataUrl(link, options);
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  return dataUrl;
}
