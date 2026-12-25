import { describe, expect, it } from "vitest";
import { getPackPages, getPackPath, getPackSlug } from "./productSlug";

describe("pack pages", () => {
  it("turns a pack size into a URL segment", () => {
    expect(getPackSlug({ label: "200 mL" })).toBe("200-ml");
    expect(getPackSlug({ label: "4.5 g" })).toBe("4-5-g");
    expect(getPackSlug({ label: "10 x 10 Tablets" })).toBe("10-x-10-tablets");
  });

  it("puts each packing under its product", () => {
    expect(getPackPath({ name: "Astone TX", slug: "astone-tx" }, { label: "200 mL" })).toBe("/products/astone-tx/200-ml");
  });

  it("skips packings without a size and repeated sizes", () => {
    const pages = getPackPages([{ label: "100 mL" }, { label: " " }, { label: "100 ML" }, { label: "200 mL" }]);
    expect(pages.map(page => [page.slug, page.index])).toEqual([["100-ml", 0], ["200-ml", 3]]);
  });
});
