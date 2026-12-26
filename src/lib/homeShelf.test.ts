import { describe, expect, it } from "vitest";
import type { ProductCarton } from "@/data/productCartons";
import type { Product } from "@/types/product";
import { buildHomeShelf, fallbackShelf, pickHeroShelf, shelfGroup, shelfName, toShelfItems } from "./homeShelf";

const faces = { front: "/f.webp", left: "/l.webp", right: "/r.webp", top: "/t.webp" };
const carton = (lengthMm: number, breadthMm: number): ProductCarton => ({ lengthMm, breadthMm, heightMm: 45, faces });
const product = (name: string, category: string, extra: Partial<Product> = {}) =>
  ({ id: name, slug: name.toLowerCase(), name, category, carton: carton(45, 85), ...extra }) as Product;

describe("home shelf", () => {
  it("shortens catalogue names to the part before the brackets", () => {
    expect(shelfName("Taximol 250 (Cefotaxime Injection I.P. 250 mg)")).toBe("Taximol 250");
    expect(shelfName("Aster AD Vitamin Baby Massage Oil – 500 mL")).toBe("Aster AD Vitamin Baby Massage Oil – 500 mL");
  });

  it("sorts real catalogue categories into plain groups", () => {
    expect(shelfGroup({ name: "Aster AD Vitamin Baby Massage Oil", category: "Pediatric Care" })).toBe("baby");
    expect(shelfGroup({ name: "Ampicillin Injection I.P. 1 g", category: "Injectables" })).toBe("antibiotics");
    expect(shelfGroup({ name: "Maxpot", category: "Electrolytes & Mineral Supplements" })).toBe("emergency");
    expect(shelfGroup({ name: "CyanoVit", category: "Vitamins & Nutritional Supplements" })).toBe("vitamins");
    expect(shelfGroup({ name: "Randoc (Ranitidine)", category: "Injectables" })).toBe("stomach");
  });

  it("leaves out products without a carton and puts featured ones first", () => {
    const items = toShelfItems([
      product("A", "Antibiotics"),
      product("B", "Antibiotics", { carton: null }),
      product("C", "Antibiotics", { featured: true }),
    ]);
    expect(items.map(i => i.id)).toEqual(["C", "A"]);
  });

  it("spreads the hero over product groups and never repeats a carton", () => {
    const items = toShelfItems([
      product("A1", "Antibiotics"), product("A2", "Antibiotics"), product("V1", "Vitamins"),
      product("T1", "Pediatric Care", { carton: carton(67, 141) }),
      product("W1", "Respiratory", { carton: carton(160, 82) }),
    ]);
    const hero = pickHeroShelf(items);
    expect(hero.map(i => i.id)).toEqual(["A1", "T1", "V1", "W1", "A2"]);
  });

  it("falls back to the cartons in /public when the catalogue has too few", () => {
    expect(buildHomeShelf([]).range).toBe(fallbackShelf);
    expect(buildHomeShelf([]).hero).toHaveLength(9);
  });
});
