import { describe, expect, it } from "vitest";
import { buildOrderSummary } from "@/lib/orderSummary";

const base = { day: "2026-12-10", openReview: 2, openRateApproval: 1, adminUrl: "https://example.com/admin/orders" };

describe("buildOrderSummary", () => {
  it("totals the day and lists waiting orders", () => {
    const s = buildOrderSummary({
      ...base,
      orders: [
        { orderNumber: "AO-261210-001", partyName: "Shiv Pharma", status: "Approved", totalQty: 100, totalAmount: 8500 },
        { orderNumber: "AO-261210-002", partyName: "Shiv Pharma", status: "Review Pending", totalQty: 50, totalAmount: 1500 },
        { orderNumber: "AO-261210-003", partyName: "Ram Medical", status: "Approved", totalQty: 10, totalAmount: 600 },
      ],
    });
    expect(s.totalAmount).toBe(10600);
    expect(s.totalQty).toBe(160);
    expect(s.subject).toContain("10-12-2026");
    expect(s.subject).toContain("3 received");
    expect(s.subject).toContain("3 waiting");
    expect(s.text).toContain("Approved: 2");
    expect(s.text.indexOf("Shiv Pharma")).toBeLessThan(s.text.indexOf("Ram Medical"));
  });

  it("handles a day with no orders", () => {
    const s = buildOrderSummary({ ...base, orders: [], openReview: 0, openRateApproval: 0 });
    expect(s.subject).not.toContain("waiting");
    expect(s.html).toContain("No orders today");
  });

  it("escapes party names in HTML", () => {
    const s = buildOrderSummary({
      ...base,
      orders: [{ orderNumber: "x", partyName: "<b>Bad</b>", status: "Approved", totalQty: 1, totalAmount: 1 }],
    });
    expect(s.html).not.toContain("<b>Bad</b>");
    expect(s.html).toContain("&lt;b&gt;Bad&lt;/b&gt;");
  });
});
