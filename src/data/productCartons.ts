import { getProductSlug } from "@/lib/productSlug";

export const cartonFaces = ["front", "back", "left", "right", "top", "bottom"] as const;
export type CartonFace = typeof cartonFaces[number];

export interface ProductCarton {
  lengthMm: number;
  breadthMm: number;
  heightMm: number;
  packLabel?: string;
  faces: Partial<Record<CartonFace, string>> & { front: string };
}

const artwork = "/cartons/dexamethasone";
export const dexamethasoneCarton: ProductCarton = {
  lengthMm: 160,
  breadthMm: 82,
  heightMm: 10,
  packLabel: "10 × 2 mL ampoules",
  faces: {
    front: `${artwork}/front.webp`,
    back: `${artwork}/back.webp`,
    left: `${artwork}/left.webp`,
    right: `${artwork}/right.webp`,
    top: `${artwork}/top.webp`,
    bottom: `${artwork}/bottom.webp`,
  },
};

// The catalogue has both a static page and a database-backed page for this product.
const dexamethasonePages = new Set([
  "dexamethasone-sodium-phosphate-injection-i-p",
  "dexamethasone-sodium-phosphate-injection-i-p-2",
  "dexamethasone-sodium-phosphate-injection-i-p-4-mg-ml",
]);

export function getProductCarton(product: { name: string; slug?: string; carton?: ProductCarton | null }) {
  if (product.carton !== undefined) return product.carton;
  return dexamethasonePages.has(getProductSlug(product)) ? dexamethasoneCarton : null;
}
