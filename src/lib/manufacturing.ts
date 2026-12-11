import type { Product } from "@/types/product";

export const manufacturingSections = [
  { slug: "hajipur", title: "Sterile Injectable Manufacturing in Hajipur, Bihar", link: "Hajipur manufacturing facility",
    description: "Aster Medicines manufactures injectable formulations in Hajipur. Explore vial and ampoule presentations and contact our Patna office for procurement enquiries." },
  { slug: "third-party-injections", title: "Third-Party Injection Manufacturing in India", link: "Third-party injection manufacturing",
    description: "Discuss contract manufacturing for your brand with Aster Medicines. Share the formulation, strength, pack and order quantity for a manufacturing quotation." },
  { slug: "dry-powder-injections", title: "Dry Powder Injections", link: "Dry powder injections",
    description: "Browse powder injections in the Aster Medicines catalogue. Compare formulations and presentations and request a quotation for your required quantity." },
  { slug: "liquid-injection-ampoules", title: "Liquid Injection Ampoules", link: "Liquid injection ampoules",
    description: "Explore injectable products supplied in ampoules. Check the catalogue presentation and specify fill volume, strength and pack when requesting a quotation." },
] as const;

export function manufacturingPath(slug: string) {
  return "/manufacturing/" + slug;
}

export function productFamily(product: Product) {
  const text = [product.category, product.name, product.description, product.dosage, ...(product.packagingOptions || [])].join(" ");
  if (/\bpowder(?:ed)?\s+(?:for\s+)?(?:intravenous\s+)?injection|\bdry powder\b/i.test(text)) return "dry-powder-injections";
  if (/\bampou?les?\b/i.test(text) && /\binj(?:ection)?\b/i.test(text)) return "liquid-injection-ampoules";
}

export function oilPackSize(name: string) {
  const match = /^aster ad (?:vitamin )?(?:baby massage )?oil\s*[-(]?\s*(\d+)\s*ml\)?$/i.exec(name.trim());
  return match ? Number(match[1]) : undefined;
}

export function procurementSummary(product: Product) {
  const size = oilPackSize(product.name);
  if (size) return `Aster AD Vitamin Baby Massage Oil in a ${size} mL bottle. Compare catalogue pack sizes and enquire about distributor pricing and bulk supply.`;
  if (isAclavVial(product)) return "A-CLAV 1.2 g is the Aster Medicines vial presentation of Amoxicillin and Potassium Clavulanate Injection I.P. Request product specifications or a bulk quotation.";
}

function isAclavVial(product: Product) {
  return /amoxicillin/i.test(product.name) && /potassium clavulanate/i.test(product.name) && /a-clav\s+1\.2\s*g\b/i.test(product.name);
}

export function productHeading(product: Product) {
  const size = oilPackSize(product.name);
  if (size) return `Aster AD Vitamin Baby Massage Oil ${size} mL`;
  if (isAclavVial(product)) return "Amoxicillin and Potassium Clavulanate Injection I.P. (A-CLAV 1.2 g)";
  if (/^pipzact 4\.5\s*g injection$/i.test(product.name.trim()) &&
      /piperacillin/i.test(product.description) && /tazobactam/i.test(product.description)) {
    return "Piperacillin and Tazobactam 4.5 g Injection (Pipzact)";
  }
  return product.name;
}

/** Heading for a packing's own page: its product name, or the product name with the pack size. */
export function packHeading(product: Product, pack: { name?: string; label: string }) {
  return pack.name?.trim() || `${productHeading(product)} ${pack.label.trim()}`;
}

export function productPresentation(product: Product) {
  const recorded = product.dosage || product.strengthVariants?.join(", ");
  // Preserve the units as written in the catalogue, including the concentration denominator.
  const namedStrength = product.name.match(/(?:^|\s)(\d+(?:\.\d+)?\s*(?:mg|mcg|gm?|%)(?:\s*\/\s*(?:\d+(?:\.\d+)?\s*)?mL|\s*w\/v)?)(?:\s+Injection)?(?:\s*\([^()]*\))?$/i)?.[1];
  return [recorded || (namedStrength && /[+]/.test(product.name) ? product.name : namedStrength), ...(product.packagingOptions || [])].filter(Boolean).join(" · ");
}
