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
  /** Fraction of inner QR width reserved for center picture (default: 0.24, max safe for H-level EC: 0.28). */
  logoRatio?: number;
  /** Foreground QR module color (default: "#11254C"). */
  fgColor?: string;
  /** Background color (default: "#FFFFFF"). */
  bgColor?: string;
  /** Render slightly rounded QR data modules (default: true). */
  roundedModules?: boolean;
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
  const logoRatio = Math.min(0.28, Math.max(0.14, options.logoRatio ?? 0.24));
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
      const maxBadgeSpan = qrInnerPx * logoRatio;
      const naturalW = image.naturalWidth || image.width || 1;
      const naturalH = image.naturalHeight || image.height || 1;
      const aspect = naturalW / naturalH;

      // Fit badge proportionally around wide or square logos without exceeding safe EC area
      const padding = maxBadgeSpan * 0.14;
      const innerMaxW = maxBadgeSpan - padding * 2;
      const innerMaxH = maxBadgeSpan - padding * 2;
      let drawW = innerMaxW;
      let drawH = drawW / aspect;
      if (drawH > innerMaxH) {
        drawH = innerMaxH;
        drawW = drawH * aspect;
      }

      // Ensure at least a subtle square minimum feel for extremely tall/wide marks
      const plateW = Math.max(drawW + padding * 2, maxBadgeSpan * 0.72);
      const plateH = Math.max(drawH + padding * 2, maxBadgeSpan * 0.72);
      const plateX = (size - plateW) / 2;
      const plateY = (size - plateH) / 2;

      ctx.save();
      drawRoundedRectPath(ctx, plateX, plateY, plateW, plateH, Math.min(plateW, plateH) * 0.16);
      ctx.fillStyle = bgColor;
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.004);
      ctx.strokeStyle = "#DCE3EF";
      ctx.stroke();

      const imgX = (size - drawW) / 2;
      const imgY = (size - drawH) / 2;
      ctx.drawImage(image, imgX, imgY, drawW, drawH);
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
