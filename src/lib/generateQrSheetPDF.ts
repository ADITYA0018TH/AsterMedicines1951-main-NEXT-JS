import { jsPDF } from "jspdf";
import { generateQrCodeDataUrl } from "@/lib/qrCode";
import { getProductPath } from "@/lib/productSlug";

export interface QrSheetProductItem {
  id: string;
  slug?: string;
  name: string;
  category?: string;
  packagingOptions?: string[];
}

const SITE_ORIGIN = "https://astermedicines.com";

function asciiSafe(text: string | undefined): string {
  if (!text) return "";
  return text
    .replace(/—|–/g, "-")
    .replace(/×/g, "x")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, " ")
    .trim();
}

export async function generateQrSheetPDF(
  items: QrSheetProductItem[],
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  if (!items.length) {
    throw new Error("Select at least one product to export QR stickers");
  }

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 12;
  const headerBottomY = 23;
  const footerTopY = pageHeight - 10;

  const cols = 3;
  const rows = 4;
  const perPage = cols * rows; // 12 stickers per A4 sheet
  const gapX = 5;
  const gapY = 5;

  const cellW = (pageWidth - marginX * 2 - gapX * (cols - 1)) / cols; // ~58.6mm
  const cellH = (footerTopY - headerBottomY - 4 - gapY * (rows - 1)) / rows; // ~61.2mm
  const totalPages = Math.ceil(items.length / perPage);
  const issueDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const drawPageChrome = (pageNum: number) => {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 16, "F");
    doc.setFillColor(234, 88, 12);
    doc.rect(0, 16, pageWidth, 1.2, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(255, 255, 255);
    doc.text("ASTER MEDICINES PVT. LTD. - CARTON QR STICKER SHEET", marginX, 10.2);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    doc.text(
      `${items.length} SKU Sticker(s)  |  ${issueDate}  |  Page ${pageNum} of ${totalPages}`,
      pageWidth - marginX,
      10.2,
      { align: "right" }
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      "Cut along dashed guides. Each QR code opens the verified live product page on astermedicines.com.",
      marginX,
      pageHeight - 4.5
    );
  };

  for (let idx = 0; idx < items.length; idx += 1) {
    const item = items[idx];
    const pageIndex = Math.floor(idx / perPage);
    const slotOnPage = idx % perPage;

    if (idx > 0 && slotOnPage === 0) {
      doc.addPage();
    }
    if (slotOnPage === 0) {
      drawPageChrome(pageIndex + 1);
    }

    onProgress?.(idx + 1, items.length);

    const col = slotOnPage % cols;
    const row = Math.floor(slotOnPage / cols);
    const x = marginX + col * (cellW + gapX);
    const y = headerBottomY + row * (cellH + gapY);

    // Sticker background + dashed cut line
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    doc.setLineDashPattern([1.2, 1.2], 0);
    doc.roundedRect(x, y, cellW, cellH, 2, 2, "FD");
    doc.setLineDashPattern([], 0);

    // Top orange micro bar
    doc.setFillColor(234, 88, 12);
    doc.rect(x + 2, y + 1.8, cellW - 4, 0.8, "F");

    const path = getProductPath({ name: item.name, slug: item.slug });
    const fullUrl = `${SITE_ORIGIN}${path}`;
    const qrDataUrl = await generateQrCodeDataUrl(fullUrl, { size: 512 });

    const qrSize = 33;
    const qrX = x + (cellW - qrSize) / 2;
    const qrY = y + 4.2;
    doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize);

    // Product Name
    const nameText = asciiSafe(item.name);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);
    const wrappedName = (doc.splitTextToSize(nameText, cellW - 6) as string[]).slice(0, 2);
    const nameY = qrY + qrSize + 3.6;
    doc.text(wrappedName, x + cellW / 2, nameY, { align: "center", lineHeightFactor: 1.15 });

    // Optional pack/category line
    const metaLabel = asciiSafe(item.packagingOptions?.[0] || item.category || "");
    if (metaLabel) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.4);
      doc.setTextColor(71, 85, 105);
      const metaY = nameY + wrappedName.length * 3.1 + 1.2;
      doc.text(metaLabel.slice(0, 36), x + cellW / 2, metaY, { align: "center" });
    }

    // Short live slug path badge at bottom
    doc.setFillColor(241, 245, 249);
    doc.rect(x + 1.5, y + cellH - 6.2, cellW - 3, 4.7, "F");
    doc.setFont("courier", "bold");
    doc.setFontSize(5.5);
    doc.setTextColor(30, 41, 59);
    const shortSlug = asciiSafe(path.replace(/^\/products\//, ""));
    doc.text(`/products/${shortSlug}`.slice(0, 34), x + cellW / 2, y + cellH - 3, {
      align: "center",
    });
  }

  const dateStamp = new Date().toISOString().split("T")[0];
  doc.save(`aster-carton-qr-sheet-${dateStamp}.pdf`);
}
