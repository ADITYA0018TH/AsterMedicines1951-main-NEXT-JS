import phrases from "./hindi.json";
import catalogue from "./hindi-catalogue.json";

/**
 * Hindi for the public site, keyed by the English text it replaces.
 * Components pass the English text to tx() from useLanguage(); a phrase missing here
 * simply stays in English. `{name}` placeholders are filled in by tx().
 * src/data/hindi.test.ts fails when a tx()/msg()/<T> phrase has no entry.
 */
export const hindi: Record<string, string> = { ...catalogue, ...phrases };

/**
 * Hindi for a product feature tag such as "Category: Antibiotics" or "Quality Assured".
 * Category and description text from the database is looked up in hindi-catalogue.json,
 * keyed by the exact English saved in the admin, so edited text falls back to English.
 */
export function featureText(feature: string, tx: (english: string, vars?: Record<string, string | number>) => string) {
  const category = /^Category: (.+)$/.exec(feature)?.[1];
  return category ? tx("Category: {category}", { category: tx(category) }) : tx(feature);
}

/** Marks an English string in a data array as translatable, so the coverage test sees it. */
export function msg<S extends string>(text: S): S {
  return text;
}
