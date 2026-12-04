import { getProductSlug } from "@/lib/productSlug";

export const cartonFaces = ["front", "back", "left", "right", "top", "bottom"] as const;
export type CartonFace = typeof cartonFaces[number];

export interface ProductCarton {
  lengthMm: number;
  breadthMm: number;
  heightMm: number;
  packLabel?: string;
  artworkNote?: string;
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

const adOilArtwork = "/cartons/aster-ad-oil-100ml-115mm";
const adOil100mlCarton: ProductCarton = {
  lengthMm: 44,
  breadthMm: 115,
  heightMm: 44,
  packLabel: "100 mL bottle",
  faces: {
    front: `${adOilArtwork}/front.webp`,
    back: `${adOilArtwork}/back.webp`,
    left: `${adOilArtwork}/left.webp`,
    right: `${adOilArtwork}/right.webp`,
    top: `${adOilArtwork}/top.webp`,
    bottom: `${adOilArtwork}/bottom.webp`,
  },
};

const phenovilArtwork = "/cartons/phenovil";
export const phenovilCarton: ProductCarton = {
  lengthMm: 160,
  breadthMm: 82,
  heightMm: 10,
  packLabel: "10 × 2 mL ampoules",
  artworkNote: "The back, right and bottom are illustrative views.",
  faces: {
    front: `${phenovilArtwork}/front.webp`,
    left: `${phenovilArtwork}/left.webp`,
    right: `${phenovilArtwork}/right.webp`,
    back: `${phenovilArtwork}/back.webp`,
    top: `${phenovilArtwork}/top.webp`,
    bottom: `${phenovilArtwork}/bottom.webp`,
  },
};

const phenovilNames = new Set(["phenovil", "phenovil-injection", "phenovil-injection-2-ml", "phenovil-injection-2ml"]);
const pheniramineNames = new Set([
  "pheniramine-maleate-injection", "pheniramine-maleate-injection-ip", "pheniramine-maleate-injection-i-p",
]);

export function getProductCarton(product: {
  name: string;
  slug?: string;
  carton?: ProductCarton | null;
  packagingOptions?: string[];
}) {
  if (product.carton !== undefined) return product.carton;
  const slug = getProductSlug(product);
  if (slug === "aster-ad-vitamin-baby-massage-oil-100ml") return adOil100mlCarton;
  const name = getProductSlug({ name: product.name });
  const packs = product.packagingOptions ?? [];
  const matchesPhenovilPack = packs.some(pack => /\b10\s*[x×*]\s*2\s*ml\b/i.test(pack));
  if (phenovilNames.has(slug) || phenovilNames.has(name)) {
    return !packs.length || matchesPhenovilPack ? phenovilCarton : null;
  }
  if (matchesPhenovilPack && (pheniramineNames.has(slug) || pheniramineNames.has(name))) return phenovilCarton;
  return dexamethasonePages.has(slug) ? dexamethasoneCarton : null;
}
