type ProductSlugInput = {
  id?: string | number;
  name: string;
  slug?: string | null;
  /** Set on a catalogue card for one packing: the packing's own page. */
  path?: string;
};

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;
const NUMERIC_ID_PATTERN = /^\d+$/;

export function normalizeProductRouteSegment(segment: string): string {
  if (!segment) {
    return "";
  }

  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    decoded = segment;
  }

  return decoded.trim().replace(/^\/+|\/+$/g, "");
}

export function slugifyProductName(name: string): string {
  if (!name) {
    return "product";
  }

  const normalizedName = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const slug = normalizedName
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "product";
}

function normalizeStoredSlug(slug: string): string {
  return slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getProductSlug(product: ProductSlugInput): string {
  if (product.slug) {
    const normalizedSlug = normalizeStoredSlug(product.slug);
    if (normalizedSlug) {
      return normalizedSlug;
    }
  }

  return slugifyProductName(product.name);
}

export function getLegacyProductSlug(
  name: string,
  id: string | number,
): string {
  return `${slugifyProductName(name)}-${String(id)}`;
}

export function getProductPath(product: ProductSlugInput): string {
  if (product.path) return product.path;
  return `/products/${getProductSlug(product)}`;
}

export function extractIdentifierFromProductSegment(
  segment: string,
): string | null {
  const normalized = normalizeProductRouteSegment(segment);
  if (!normalized) {
    return null;
  }

  if (
    OBJECT_ID_PATTERN.test(normalized) ||
    NUMERIC_ID_PATTERN.test(normalized)
  ) {
    return normalized;
  }

  const parts = normalized.split("-");
  const lastPart = parts[parts.length - 1] || "";

  if (OBJECT_ID_PATTERN.test(lastPart) || NUMERIC_ID_PATTERN.test(lastPart)) {
    return lastPart;
  }

  return null;
}

type PackSlugInput = { label: string };

/** URL segment for one packing, taken from its pack size, e.g. "200 mL" -> "200-ml". */
export function getPackSlug(pack: PackSlugInput): string {
  return slugifyProductName(pack.label.replace(/(\d)\.(\d)/g, "$1-$2"));
}

/** Path of a packing's own page, e.g. /products/astone-tx/200-ml. */
export function getPackPath(product: ProductSlugInput, pack: PackSlugInput): string {
  return `${getProductPath(product)}/${getPackSlug(pack)}`;
}

/** Packings that can have a page: a pack size is set and no earlier packing used the same URL. */
export function getPackPages<T extends PackSlugInput>(packs: T[] | undefined): { pack: T; index: number; slug: string }[] {
  const seen = new Set<string>();
  const pages: { pack: T; index: number; slug: string }[] = [];
  (packs || []).forEach((pack, index) => {
    if (!pack.label?.trim()) return;
    const slug = getPackSlug(pack);
    if (seen.has(slug)) return;
    seen.add(slug);
    pages.push({ pack, index, slug });
  });
  return pages;
}

/** The pack size written in a product name, e.g. "Aster AD Oil – 500 mL" -> "500 mL". */
export function sizeFromName(name: string): string | null {
  const matches = [...name.matchAll(/(\d+(?:\.\d+)?)\s*(ml|l|ltr|g|gm|kg|mg|mcg|tablets?|tabs?|capsules?|caps?|vials?|ampoules?)\b/gi)];
  const last = matches[matches.length - 1];
  if (!last) return null;
  const unit = last[2].toLowerCase() === "ml" ? "mL" : last[2].toLowerCase() === "l" ? "L" : last[2];
  return `${last[1]} ${unit}`;
}

