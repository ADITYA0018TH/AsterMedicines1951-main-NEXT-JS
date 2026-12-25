import { describe, expect, it } from "vitest";
import { extractMolecules, rankRelatedProducts, relatedReason } from "./relatedProducts";

const keys = (name: string, composition?: string) => extractMolecules({ name, composition }).map(m => m.label);

describe("molecules", () => {
  it("reads actives from the composition, without strengths or vehicles", () => {
    expect(keys("x", "Frusemide 20mg in 2ml sterile aqueous solution")).toEqual(["Frusemide"]);
    expect(keys("x", "Sodium Bicarbonate 7.5% W/V in sterile water for injection")).toEqual(["Sodium Bicarbonate"]);
    expect(keys("x", "Fungal Diastase 50mg, Pepsin 10mg per 5ml")).toEqual(["Fungal Diastase", "Pepsin"]);
    expect(keys("x", "Dextrose Monohydrate 25% W/V")).toEqual(["Dextrose"]);
  });

  it("skips excipients", () => {
    expect(keys("x", "Vitamin A, Vitamin E, Olive Oil, Light Liquid Paraffin")).toEqual(["Vitamin A", "Vitamin E"]);
  });

  it("falls back to the name when no composition is stored", () => {
    expect(keys("Ondansetron Injection I.P. 2ml", "Available on request - Please contact")).toEqual(["Ondansetron"]);
    expect(keys("Piperacillin and Tazobactam for Injection I.P. 4.5g")).toEqual(["Piperacillin", "Tazobactam"]);
  });
});

describe("related products", () => {
  const current = { id: "1", name: "Dexamethasone Sodium Phosphate Injection", category: "Steroids", sizeGroup: "g1" };

  it("ranks shared molecules above shared category and leaves out unrelated products", () => {
    const ranked = rankRelatedProducts(current, [
      { id: "3", name: "Betamethasone Injection", category: "Steroids" },
      { id: "2", name: "Dexamethasone Injection 8mg", category: "Injectables" },
      { id: "4", name: "Paracetamol Infusion", category: "Analgesics" },
    ]);
    expect(ranked.map(m => m.product.id)).toEqual(["2", "3"]);
    expect(relatedReason(ranked[0], current.category)).toBe("Also contains Dexamethasone");
    expect(relatedReason(ranked[1], current.category)).toBe("Also in Steroids");
  });

  it("leaves out the product itself and its linked sizes", () => {
    const ranked = rankRelatedProducts(current, [
      { id: "1", name: "Dexamethasone Sodium Phosphate Injection", category: "Steroids" },
      { id: "5", name: "Dexamethasone 30ml vial", category: "Steroids", sizeGroup: "g1" },
    ]);
    expect(ranked).toEqual([]);
  });

  it("stops at the limit", () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, name: `Item ${i}`, category: "Steroids" }));
    expect(rankRelatedProducts(current, many)).toHaveLength(4);
  });
});
