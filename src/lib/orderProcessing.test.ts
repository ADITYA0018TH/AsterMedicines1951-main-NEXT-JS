import { describe, expect, it } from "vitest";
import {
  approvalBlockers,
  computeTotals,
  decideStatus,
  normalizeMobile,
  repriceEditedItems,
} from "@/lib/orderProcessing";

const products = [
  { id: "p1", name: "Pipzact 4.5g", price: 90 },
  { id: "p2", name: "Randoc 2ml", price: 6 },
];
const party = { approvedRates: [{ productId: "p1", productName: "Pipzact 4.5g", rate: 85 }] };

describe("normalizeMobile", () => {
  it("adds 91 to 10-digit numbers", () => {
    expect(normalizeMobile("98765 43210")).toBe("919876543210");
    expect(normalizeMobile("09876543210")).toBe("919876543210");
  });
});

describe("repriceEditedItems", () => {
  it("uses the party rate and treats a picked product as confirmed", () => {
    const [item] = repriceEditedItems([{ rawName: "pipz", productId: "p1", qty: 100 }], products, party);
    expect(item).toMatchObject({ productId: "p1", matchScore: 1, approvedRate: 85, amount: 8500 });
    expect(item.flags).toEqual([]);
  });

  it("flags a rate below the approved rate", () => {
    const [item] = repriceEditedItems([{ rawName: "x", productId: "p1", qty: 10, rate: 80 }], products, party);
    expect(item.flags).toContain("below-approved-rate");
    expect(item.amount).toBe(800);
  });

  it("falls back to list price and fuzzy match", () => {
    const [item] = repriceEditedItems([{ rawName: "Randoc", qty: 10 }], products, null);
    expect(item).toMatchObject({ productId: "p2", approvedRate: 6, amount: 60 });
  });

  it("flags unmatched and missing qty", () => {
    const [item] = repriceEditedItems([{ rawName: "Zzqx", qty: 0 }], products, null);
    expect(item.flags).toEqual(expect.arrayContaining(["unmatched", "no-qty", "no-rate"]));
  });
});

describe("approval rules", () => {
  it("blocks empty orders and unmatched items", () => {
    expect(approvalBlockers([])).toHaveLength(1);
    const items = repriceEditedItems([{ rawName: "Zzqx", qty: 5 }], products, null);
    expect(approvalBlockers(items)[0]).toMatch(/unmatched/);
  });

  it("sends below-rate orders to rate approval", () => {
    const items = repriceEditedItems([{ rawName: "x", productId: "p1", qty: 10, rate: 80 }], products, party);
    expect(decideStatus(items)).toBe("Rate Approval Pending");
  });

  it("totals qty and amount", () => {
    const items = repriceEditedItems(
      [
        { rawName: "a", productId: "p1", qty: 10 },
        { rawName: "b", productId: "p2", qty: 5 },
      ],
      products,
      party
    );
    expect(computeTotals(items)).toEqual({ totalQty: 15, totalAmount: 880 });
  });
});
