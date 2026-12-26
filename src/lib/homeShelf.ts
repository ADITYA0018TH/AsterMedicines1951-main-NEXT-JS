import { cartonFaces, getProductCarton, type ProductCarton } from "@/data/productCartons";
import { msg } from "@/data/hindi";
import { getProductPath } from "@/lib/productSlug";
import type { Product } from "@/types/product";

/**
 * Turns the catalogue into the small records the home page needs: the hero shelf and the
 * browsable range. Runs on the server, so only these fields reach the browser.
 */
export const shelfGroups = [
  { id: "antibiotics", label: msg("Antibiotics") },
  { id: "emergency", label: msg("Emergency and electrolytes") },
  { id: "pain", label: msg("Pain and anaesthesia") },
  { id: "breathing", label: msg("Allergy and breathing") },
  { id: "stomach", label: msg("Stomach and nausea") },
  { id: "vitamins", label: msg("Vitamins and syrups") },
  { id: "baby", label: msg("Baby care") },
] as const;
export type ShelfGroup = (typeof shelfGroups)[number]["id"];

export interface ShelfItem {
  id: string;
  name: string;
  fullName: string;
  href: string;
  group: ShelfGroup;
  carton: ProductCarton;
}

// First match wins: "Aster AD Vitamin" is baby care before it is a vitamin.
const groupRules: [ShelfGroup, RegExp][] = [
  ["baby", /p(a)?ediatric|baby/i],
  ["antibiotics", /antibiotic|ampicillin|penem|cef|cillin/i],
  ["pain", /analges|anti-inflam|an(a)?esthet|lignocaine/i],
  ["breathing", /allerg|histamin|respirat|bronch|corticosteroid/i],
  ["stomach", /antiemetic|digest|ranitidine/i],
  ["vitamins", /vitamin|nutrition|syrup/i],
];

export function shelfGroup(product: Pick<Product, "name" | "category">): ShelfGroup {
  const text = `${product.category} ${product.name}`;
  return groupRules.find(([, rule]) => rule.test(text))?.[0] ?? "emergency";
}

/** "Taximol 250 (Cefotaxime Injection I.P. 250 mg)" is too long for a shelf label: keep "Taximol 250". */
export function shelfName(name: string) {
  return name.split("(")[0].replace(/[\s–-]+$/, "").trim() || name.trim();
}

export function toShelfItems(products: Product[]): ShelfItem[] {
  const items = products.flatMap(product => {
    const carton = product.carton ?? getProductCarton(product) ?? product.packVariants?.find(pack => pack.carton)?.carton;
    if (!carton?.faces?.front) return [];
    const { lengthMm, breadthMm, heightMm, packLabel, faces } = carton;
    return [{
      item: {
        id: product.id,
        name: shelfName(product.name),
        fullName: product.name.trim(),
        href: getProductPath(product),
        group: shelfGroup(product),
        carton: {
          lengthMm, breadthMm, heightMm,
          ...(packLabel ? { packLabel } : {}),
          faces: Object.fromEntries(cartonFaces.flatMap(face => (faces[face] ? [[face, faces[face]]] : []))) as ProductCarton["faces"],
        },
      },
      featured: Boolean(product.featured),
    }];
  });
  // Products marked "featured" in the admin come first; the rest keep the catalogue order.
  return [...items.filter(i => i.featured), ...items.filter(i => !i.featured)].map(i => i.item);
}

type Shape = "vial" | "tall" | "wide";
export function cartonShape({ lengthMm, breadthMm }: ProductCarton): Shape {
  if (lengthMm > breadthMm) return "wide";
  return breadthMm >= 110 ? "tall" : "vial";
}

const heroPattern: Shape[] = ["vial", "tall", "vial", "wide", "vial", "tall", "vial", "wide", "vial"];

/** Picks the hero line-up: a fixed rhythm of shapes, spread over as many product groups as possible. */
export function pickHeroShelf(items: ShelfItem[]): ShelfItem[] {
  const pool = items.filter(({ carton: { faces } }) => faces.left && faces.right && faces.top);
  const used = new Set<ShelfItem>();
  const groupUse = new Map<ShelfGroup, number>();
  const line: ShelfItem[] = [];
  for (const shape of heroPattern) {
    const candidates = pool.filter(item => !used.has(item) && cartonShape(item.carton) === shape);
    if (!candidates.length) continue;
    const pick = candidates.reduce((best, item) =>
      (groupUse.get(item.group) ?? 0) < (groupUse.get(best.group) ?? 0) ? item : best);
    used.add(pick);
    groupUse.set(pick.group, (groupUse.get(pick.group) ?? 0) + 1);
    line.push(pick);
  }
  return line;
}

const local = (folder: string, name: string, group: ShelfGroup, size: [number, number, number]): ShelfItem => ({
  id: folder,
  name,
  fullName: name,
  href: `/products?q=${encodeURIComponent(name.split(" ")[0])}`,
  group,
  carton: {
    lengthMm: size[0], breadthMm: size[1], heightMm: size[2],
    faces: Object.fromEntries(cartonFaces.map(face => [face, `/cartons/${folder}/${face}.webp`])) as ProductCarton["faces"],
  },
});

/** Shown when the database cannot be read, so the page never opens on an empty shelf. */
export const fallbackShelf: ShelfItem[] = [
  local("pipzact-4-5g", "Pipzact 4.5 g", "antibiotics", [45, 85, 45]),
  local("alcain", "Alcain Injection", "pain", [45, 85, 45]),
  local("phamag", "Phamag Injection", "emergency", [45, 85, 45]),
  local("ampicor-1g", "Ampicor 1 g", "antibiotics", [45, 85, 45]),
  local("adcain", "Adcain Injection", "pain", [45, 85, 45]),
  local("astone-tx", "Astone TX Syrup", "vitamins", [72, 185, 72]),
  local("aster-ad-oil-500ml", "Aster AD Baby Oil", "baby", [67, 141, 67]),
  local("dexamethasone", "Dexamethasone Injection", "breathing", [160, 82, 10]),
  local("aline", "Aline (Adrenaline)", "emergency", [160, 82, 10]),
];

export function buildHomeShelf(products: Product[]) {
  const items = toShelfItems(products);
  const range = items.length >= 5 ? items : fallbackShelf;
  const hero = pickHeroShelf(range);
  return { range, hero: hero.length >= 5 ? hero : pickHeroShelf(fallbackShelf) };
}
