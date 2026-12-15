import phrases from "./hindi.json";

/**
 * Hindi for the public site, keyed by the English text it replaces.
 * Components pass the English text to tx() from useLanguage(); a phrase missing here
 * simply stays in English. `{name}` placeholders are filled in by tx().
 * src/data/hindi.test.ts fails when a tx()/msg()/<T> phrase has no entry.
 */
export const hindi: Record<string, string> = phrases;

/** Marks an English string in a data array as translatable, so the coverage test sees it. */
export function msg<S extends string>(text: S): S {
  return text;
}
