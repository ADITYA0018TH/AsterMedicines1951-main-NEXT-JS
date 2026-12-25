import { describe, expect, it } from "vitest";
import { matchProduct, parseOrderLine, parseOrderText } from "@/lib/orderParser";

describe("parseOrderLine", () => {
  it("reads plain name + qty", () => {
    expect(parseOrderLine("A-Dexa 5000")).toMatchObject({ qty: 5000 });
  });

  it("keeps strength in the name and reads @ rate", () => {
    const item = parseOrderLine("Pipzact 4.5g - 2000 vials @85");
    expect(item).toMatchObject({ qty: 2000, rate: 85 });
    expect(item?.rawName).toMatch(/4\.5g/i);
  });

  it("reads 'x qty' and 'rate N'", () => {
    expect(parseOrderLine("2. Randoc 2ml x 3000 rate 5")).toMatchObject({ qty: 3000, rate: 5 });
  });

  it("reads Hindi digits", () => {
    expect(parseOrderLine("३००० M Vital")).toMatchObject({ qty: 3000 });
  });

  it("ignores greetings", () => {
    expect(parseOrderLine("Good morning sir")).toBeNull();
  });
});

describe("parseOrderText", () => {
  it("splits a message into items and drops noise", () => {
    const items = parseOrderText("Hello sir\nA-Dexa 5000\nRandoc 2ml x 3000\nThanks");
    expect(items).toHaveLength(2);
  });
});

describe("matchProduct", () => {
  const products = [
    { id: "1", name: "Pipzact 4.5g", price: 90 },
    { id: "2", name: "Randoc 2ml", price: 6 },
  ];

  it("matches a short name to the full product", () => {
    expect(matchProduct("Pipzact", products).product?.id).toBe("1");
  });

  it("returns null for unknown names", () => {
    expect(matchProduct("Zzqx", products).product).toBeNull();
  });
});
