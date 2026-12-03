import { getProductCarton } from "@/data/productCartons";
import type { Product } from "@/types/product";

function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase()
    .replace(/(\d)\s*[x×]\s*(?=\d)/g, "$1 x ")
    .replace(/(\d)\s*(?=mg\b|mcg\b|g\b|ml\b|l\b|iu\b|%)/g, "$1 ")
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ").trim();
}

export function matchesCatalogueSearch(product: Product, query: string) {
  const term = normalize(query);
  if (!term) return true;
  const fields = [product.name, product.description, product.composition, product.dosage,
    ...(product.strengthVariants || []), ...(product.packagingOptions || []), getProductCarton(product)?.packLabel];
  return fields.some(field => {
    if (!field) return false;
    const value = normalize(field);
    if (!/^\d/.test(term)) return value.includes(term);
    // A search for 4 mg must not match 14 mg or 0.4 mg.
    let index = value.indexOf(term);
    while (index !== -1) {
      const startsAtNumber = index === 0 || !/[\d.]/.test(value[index - 1]);
      const endsAtNumber = !/\d$/.test(term) || !/[\d.]/.test(value.charAt(index + term.length));
      if (startsAtNumber && endsAtNumber) return true;
      index = value.indexOf(term, index + 1);
    }
    return false;
  });
}
