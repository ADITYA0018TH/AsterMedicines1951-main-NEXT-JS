import { describe, expect, it } from "vitest";
import { buildPartyMatrix, buildPartyMatrixSheet } from "@/lib/orderExport";

const products = [
  { id: "p1", name: "ADRENALINE INJ" },
  { id: "p2", name: "ATROPINE INJ" },
];

describe("buildPartyMatrix", () => {
  const orders = [
    { partyName: "Khatri", status: "Approved", items: [{ rawName: "atropine", productId: "p2", qty: 100 }] },
    { partyName: "Suresh Medical", status: "Review Pending", items: [{ rawName: "atropine", productId: "p2", qty: 50 }, { rawName: "Xyz drops", qty: 10 }] },
    { partyName: "Khatri", status: "Approved", items: [{ rawName: "atro", productId: "p2", qty: 20 }] },
    { partyName: "Ravi", status: "Rejected", items: [{ rawName: "adr", productId: "p1", qty: 999 }] },
  ];
  const m = buildPartyMatrix(orders, products);

  it("makes one column per party, skipping rejected orders", () => {
    expect(m.parties).toEqual(["Khatri", "Suresh Medical"]);
  });

  it("sums qty per product per party and keeps every product row", () => {
    expect(m.rows[0]).toMatchObject({ name: "ADRENALINE INJ", qty: [0, 0], total: 0 });
    expect(m.rows[1]).toMatchObject({ name: "ATROPINE INJ", qty: [120, 50], total: 170 });
  });

  it("adds unmatched items as their own rows", () => {
    expect(m.rows[2]).toMatchObject({ name: "Xyz drops", qty: [0, 10], unmatched: true });
  });

  it("writes formulas for TOTAL and Stock Remaining", () => {
    const ws = buildPartyMatrixSheet(m, "10/12/2026");
    expect(ws["A2"].v).toBe("S.No.");
    expect(ws["C1"].v).toBe("Khatri Order");
    expect(ws["E4"]).toMatchObject({ v: 170, f: "SUM(C4:D4)" });
    expect(ws["G4"]).toMatchObject({ f: "E4-N(F4)" });
    expect(ws["F1"].v).toBe("10/12/2026");
    expect(ws["!ref"]).toBe("A1:G5");
  });
});

describe("writeWorkbookWithFrozenFirstSheet", () => {
  it("freezes the S.No. and Item Description columns", async () => {
    const XLSX = (await import("xlsx-js-style")).default;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["a"]]), "S");
    const { writeWorkbookWithFrozenFirstSheet } = await import("@/lib/orderExport");
    const cfb = XLSX.CFB.read(writeWorkbookWithFrozenFirstSheet(wb), { type: "array" });
    const xml = new TextDecoder().decode(XLSX.CFB.find(cfb, "/xl/worksheets/sheet1.xml")!.content as Uint8Array);
    expect(xml).toContain('<pane xSplit="2" ySplit="2" topLeftCell="C3"');
    expect(XLSX.read(writeWorkbookWithFrozenFirstSheet(wb)).SheetNames).toEqual(["S"]);
  });
});
