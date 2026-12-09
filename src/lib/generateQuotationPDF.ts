import { jsPDF } from "jspdf";
import asterLogo from "@/app/api/visiting-card/aster-logo.json";

export interface QuotationLineItem {
  name: string;
  packSize: string;
  hsnCode: string;
  qty: number;
  unitRate: number;
  gstPercent: number;
}

export interface QuotationData {
  quoteNumber: string;
  issueDate: string;
  validUntil: string;
  buyerName: string;
  buyerOrganization?: string;
  buyerEmail: string;
  buyerPhone: string;
  referenceSubject?: string;
  dispatchFrom?: string;
  paymentTerms?: string;
  deliveryLeadTime?: string;
  notes?: string;
  items: QuotationLineItem[];
}

type Rgb = readonly [number, number, number];

const NAVY: Rgb = [15, 23, 42];
const ACCENT: Rgb = [234, 88, 12];
const SLATE: Rgb = [71, 85, 105];
const MUTED: Rgb = [100, 116, 139];
const BORDER: Rgb = [203, 213, 225];
const SURFACE: Rgb = [248, 250, 252];
const WHITE: Rgb = [255, 255, 255];

const LOGO_BLUE: Rgb = [25, 25, 135];
const LOGO_GOLD: Rgb = [244, 198, 25];

function drawVectorLogo(doc: jsPDF, x: number, y: number, widthMm: number): number {
  const heightMm = (widthMm * 468) / 905;
  const s = widthMm / 905;

  const paint = (polys: number[][][], fill: Rgb) => {
    doc.setFillColor(fill[0], fill[1], fill[2]);
    for (const poly of polys) {
      if (poly.length < 3) continue;
      const lines: Array<[number, number]> = [];
      for (let i = 1; i < poly.length; i += 1) {
        lines.push([(poly[i][0] - poly[i - 1][0]) * s, (poly[i][1] - poly[i - 1][1]) * s]);
      }
      doc.lines(lines, x + poly[0][0] * s, y + poly[0][1] * s, [1, 1], "F", true);
    }
  };

  paint(asterLogo.gold as number[][][], LOGO_GOLD);
  paint(asterLogo.letters as number[][][], LOGO_BLUE);
  paint(asterLogo.swoosh as number[][][], LOGO_BLUE);
  paint(asterLogo.tagline as number[][][], LOGO_BLUE);

  return heightMm;
}

function money(value: number): string {
  return `Rs. ${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function sanitizeAscii(text: string | undefined): string {
  if (!text) return "";
  return text
    .replace(/₹/g, "Rs.")
    .replace(/×/g, "x")
    .replace(/—|–/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\n]/g, " ")
    .trim();
}

export function computeQuotationTotals(items: QuotationLineItem[]) {
  let subtotal = 0;
  let totalGst = 0;

  for (const item of items) {
    const qty = Math.max(0, Number(item.qty) || 0);
    const rate = Math.max(0, Number(item.unitRate) || 0);
    const gstPct = Math.max(0, Number(item.gstPercent) || 0);
    const taxable = qty * rate;
    const gstAmt = (taxable * gstPct) / 100;
    subtotal += taxable;
    totalGst += gstAmt;
  }

  return {
    subtotal,
    totalGst,
    grandTotal: subtotal + totalGst,
  };
}

export function formatQuotationWhatsAppSummary(data: QuotationData): string {
  const { subtotal, totalGst, grandTotal } = computeQuotationTotals(data.items);
  const itemLines = data.items
    .map((item, idx) => {
      const taxable = item.qty * item.unitRate;
      const lineTotal = taxable + (taxable * item.gstPercent) / 100;
      return `${idx + 1}. ${item.name} (${item.packSize}) - Qty ${item.qty} @ Rs.${item.unitRate} + ${item.gstPercent}% GST = Rs.${lineTotal.toFixed(2)}`;
    })
    .join("\n");

  return [
    `Hello ${data.buyerName || "Sir/Madam"},`,
    `Please find your Proforma Quotation (${data.quoteNumber}) from Aster Medicines Pvt. Ltd.:`,
    "",
    itemLines,
    "",
    `Subtotal: Rs.${subtotal.toFixed(2)}`,
    `GST: Rs.${totalGst.toFixed(2)}`,
    `Grand Total: Rs.${grandTotal.toFixed(2)}`,
    `Dispatch: ${data.dispatchFrom || "Hajipur (WHO-GMP Facility) / Patna HO"}`,
    `Lead Time: ${data.deliveryLeadTime || "7-14 working days (stock) / 30-45 days (third-party)"}`,
    `Valid Until: ${data.validUntil}`,
    "",
    "I have also attached the official PDF quotation for your records.",
    "Regards, Aster Medicines Pvt. Ltd. | +91 612 3597461 | astermedicines.com",
  ].join("\n");
}

export function generateQuotationPDF(data: QuotationData, options?: { save?: boolean }): jsPDF {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const drawHeader = () => {
    doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.rect(0, 0, pageWidth, 34, "F");

    doc.setFillColor(ACCENT[0], ACCENT[1], ACCENT[2]);
    doc.rect(0, 34, pageWidth, 1.8, "F");

    // White pill card behind vector logo for crisp contrast
    doc.setFillColor(WHITE[0], WHITE[1], WHITE[2]);
    doc.roundedRect(margin, 6, 40, 22, 2.5, 2.5, "F");
    drawVectorLogo(doc, margin + 3.5, 9, 33);

    doc.setTextColor(WHITE[0], WHITE[1], WHITE[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("PROFORMA QUOTATION", pageWidth - margin, 13, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225);
    doc.text(`Ref: ${sanitizeAscii(data.quoteNumber)}`, pageWidth - margin, 19.5, {
      align: "right",
    });
    doc.text(
      `Issued: ${sanitizeAscii(data.issueDate)}   |   Valid Till: ${sanitizeAscii(data.validUntil)}`,
      pageWidth - margin,
      25.5,
      { align: "right" }
    );
  };

  const drawFooter = (pageNum: number, totalPages: number) => {
    const footerY = pageHeight - 10;
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.line(margin, footerY - 4, pageWidth - margin, footerY - 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(
      "Aster Medicines Pvt. Ltd. | Head Office: Patna - 800020 | Plant: Industrial Area, Hajipur - 844101 | astermedicines.com",
      margin,
      footerY
    );
    doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - margin, footerY, {
      align: "right",
    });
  };

  drawHeader();

  let y = 42;

  // Seller & Buyer info boxes
  const halfW = (contentWidth - 6) / 2;
  const boxHeight = 38;

  // Seller card
  doc.setFillColor(SURFACE[0], SURFACE[1], SURFACE[2]);
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.roundedRect(margin, y, halfW, boxHeight, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(ACCENT[0], ACCENT[1], ACCENT[2]);
  doc.text("SUPPLIER / MANUFACTURER", margin + 4, y + 6);

  doc.setFontSize(9.5);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text("Aster Medicines Pvt. Ltd.", margin + 4, y + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  doc.text("Plant: Plot E-4 (Part), Phase-II, Ind. Area,", margin + 4, y + 17.5);
  doc.text("Hajipur, Vaishali, Bihar - 844101", margin + 4, y + 22);
  doc.text("Head Office: Near Devi Asthan, Patna - 800020", margin + 4, y + 26.5);
  doc.text("Tel: +91 612 3597461 | info@astermedicines.com", margin + 4, y + 31.5);

  // Buyer card
  const buyerX = margin + halfW + 6;
  doc.setFillColor(SURFACE[0], SURFACE[1], SURFACE[2]);
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.roundedRect(buyerX, y, halfW, boxHeight, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(ACCENT[0], ACCENT[1], ACCENT[2]);
  doc.text("PREPARED FOR (BUYER / INSTITUTION)", buyerX + 4, y + 6);

  doc.setFontSize(9.5);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  const buyerTitle = sanitizeAscii(data.buyerOrganization || data.buyerName || "Valued Partner");
  doc.text(buyerTitle.slice(0, 42), buyerX + 4, y + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  doc.text(`Attn: ${sanitizeAscii(data.buyerName || "-")}`.slice(0, 48), buyerX + 4, y + 17.5);
  doc.text(`Phone: ${sanitizeAscii(data.buyerPhone || "-")}`.slice(0, 48), buyerX + 4, y + 22);
  doc.text(`Email: ${sanitizeAscii(data.buyerEmail || "-")}`.slice(0, 48), buyerX + 4, y + 26.5);
  if (data.referenceSubject) {
    doc.text(
      `Enquiry: ${sanitizeAscii(data.referenceSubject)}`.slice(0, 48),
      buyerX + 4,
      y + 31.5
    );
  }

  y += boxHeight + 8;

  // Table column geometry (sum = 182mm)
  const cols = {
    idx: { x: margin, w: 9, label: "#" },
    name: { x: margin + 9, w: 57, label: "Product / Formulation" },
    pack: { x: margin + 66, w: 28, label: "Pack Size" },
    hsn: { x: margin + 94, w: 16, label: "HSN" },
    qty: { x: margin + 110, w: 16, label: "MOQ/Qty" },
    rate: { x: margin + 126, w: 22, label: "Rate (Rs.)" },
    gst: { x: margin + 148, w: 12, label: "GST" },
    total: { x: margin + 160, w: 22, label: "Amount" },
  };

  const drawTableHeader = (topY: number) => {
    doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.rect(margin, topY, contentWidth, 9, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(WHITE[0], WHITE[1], WHITE[2]);
    doc.text(cols.idx.label, cols.idx.x + 2, topY + 6);
    doc.text(cols.name.label, cols.name.x + 2, topY + 6);
    doc.text(cols.pack.label, cols.pack.x + 2, topY + 6);
    doc.text(cols.hsn.label, cols.hsn.x + 2, topY + 6);
    doc.text(cols.qty.label, cols.qty.x + cols.qty.w - 2, topY + 6, { align: "right" });
    doc.text(cols.rate.label, cols.rate.x + cols.rate.w - 2, topY + 6, { align: "right" });
    doc.text(cols.gst.label, cols.gst.x + cols.gst.w - 2, topY + 6, { align: "right" });
    doc.text(cols.total.label, cols.total.x + cols.total.w - 2, topY + 6, { align: "right" });
    return topY + 9;
  };

  y = drawTableHeader(y);

  data.items.forEach((item, index) => {
    const productLines = doc.splitTextToSize(sanitizeAscii(item.name || "Pharmaceutical Product"), cols.name.w - 4) as string[];
    const packLines = doc.splitTextToSize(sanitizeAscii(item.packSize || "-"), cols.pack.w - 4) as string[];
    const maxLines = Math.max(productLines.length, packLines.length, 1);
    const rowHeight = Math.max(9, maxLines * 4.2 + 4.5);

    if (y + rowHeight > pageHeight - 58) {
      doc.addPage();
      drawHeader();
      y = 42;
      y = drawTableHeader(y);
    }

    if (index % 2 === 1) {
      doc.setFillColor(SURFACE[0], SURFACE[1], SURFACE[2]);
      doc.rect(margin, y, contentWidth, rowHeight, "F");
    }

    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.line(margin, y + rowHeight, margin + contentWidth, y + rowHeight);

    const qty = Math.max(0, Number(item.qty) || 0);
    const rate = Math.max(0, Number(item.unitRate) || 0);
    const gstPct = Math.max(0, Number(item.gstPercent) || 0);
    const lineAmount = qty * rate * (1 + gstPct / 100);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
    doc.text(String(index + 1), cols.idx.x + 2, y + 5.5);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(productLines, cols.name.x + 2, y + 5.5);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
    doc.text(packLines, cols.pack.x + 2, y + 5.5);
    doc.text(sanitizeAscii(item.hsnCode || "3004"), cols.hsn.x + 2, y + 5.5);
    doc.text(qty.toLocaleString("en-IN"), cols.qty.x + cols.qty.w - 2, y + 5.5, { align: "right" });
    doc.text(rate.toFixed(2), cols.rate.x + cols.rate.w - 2, y + 5.5, { align: "right" });
    doc.text(`${gstPct}%`, cols.gst.x + cols.gst.w - 2, y + 5.5, { align: "right" });

    doc.setFont("helvetica", "bold");
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(lineAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), cols.total.x + cols.total.w - 2, y + 5.5, {
      align: "right",
    });

    y += rowHeight;
  });

  if (y + 56 > pageHeight - 16) {
    doc.addPage();
    drawHeader();
    y = 44;
  } else {
    y += 6;
  }

  // Totals block (right side) & Notes/Terms (left side)
  const { subtotal, totalGst, grandTotal } = computeQuotationTotals(data.items);
  const termsW = 104;
  const totalsX = margin + termsW + 6;
  const totalsW = contentWidth - termsW - 6;

  doc.setFillColor(SURFACE[0], SURFACE[1], SURFACE[2]);
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.roundedRect(totalsX, y, totalsW, 28, 2, 2, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  doc.text("Taxable Subtotal:", totalsX + 4, y + 7);
  doc.text(money(subtotal), totalsX + totalsW - 4, y + 7, { align: "right" });

  doc.text("Total GST:", totalsX + 4, y + 13.5);
  doc.text(money(totalGst), totalsX + totalsW - 4, y + 13.5, { align: "right" });

  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.line(totalsX + 4, y + 17, totalsX + totalsW - 4, y + 17);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text("Grand Total:", totalsX + 4, y + 23.5);
  doc.setTextColor(ACCENT[0], ACCENT[1], ACCENT[2]);
  doc.text(money(grandTotal), totalsX + totalsW - 4, y + 23.5, { align: "right" });

  // Commercial Terms Card (left)
  doc.setFillColor(SURFACE[0], SURFACE[1], SURFACE[2]);
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.roundedRect(margin, y, termsW, 46, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(ACCENT[0], ACCENT[1], ACCENT[2]);
  doc.text("PATNA / HAJIPUR COMMERCIAL TERMS", margin + 4, y + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  const termsLines = [
    `* Dispatch Point: ${sanitizeAscii(data.dispatchFrom || "Hajipur WHO-GMP Plant / Patna Head Office")}`,
    `* Payment Terms: ${sanitizeAscii(data.paymentTerms || "50% Advance with PO, balance before dispatch")}`,
    `* Delivery Lead Time: ${sanitizeAscii(data.deliveryLeadTime || "7-14 working days (ready stock) / 30-45 days (custom)")}`,
    `* Freight & Insurance: Ex-works Hajipur / Patna unless specified; cold-chain where applicable.`,
  ];
  if (data.notes) {
    termsLines.push(`* Notes: ${sanitizeAscii(data.notes)}`);
  }
  const wrappedTerms = doc.splitTextToSize(termsLines.join("\n"), termsW - 8) as string[];
  doc.text(wrappedTerms.slice(0, 9), margin + 4, y + 11.5);

  // Signatory box under totals
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.roundedRect(totalsX, y + 31, totalsW, 15, 2, 2, "D");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text("For Aster Medicines Pvt. Ltd.", totalsX + totalsW / 2, y + 37, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text("Authorized Commercial Signatory", totalsX + totalsW / 2, y + 43, {
    align: "center",
  });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    drawFooter(i, totalPages);
  }

  if (options?.save !== false) {
    const safeQuote = sanitizeAscii(data.quoteNumber || "quotation")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    doc.save(`aster-proforma-${safeQuote}.pdf`);
  }

  return doc;
}
