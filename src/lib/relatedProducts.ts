import { decodeProductText } from '@/lib/productText';

/** What the related-products ranking needs to know about each product. */
export type RelatedCandidate = {
  id: string;
  name: string;
  category: string;
  composition?: string;
  sizeGroup?: string;
};

export type RelatedMatch<T extends RelatedCandidate> = {
  product: T;
  /** Molecules this product shares with the one being viewed, as printed on the viewed product. */
  sharedMolecules: string[];
  sameCategory: boolean;
};

// Words that describe the dosage form or pharmacopoeia, not the molecule.
const FORM_WORDS = new Set([
  'injection', 'injections', 'inj', 'infusion', 'tablet', 'tablets', 'tab', 'tabs', 'capsule', 'capsules', 'cap',
  'syrup', 'suspension', 'solution', 'drops', 'drop', 'ointment', 'cream', 'gel', 'lotion', 'powder', 'sachet',
  'vial', 'vials', 'ampoule', 'ampoules', 'amp', 'bottle', 'oral', 'sterile', 'for', 'ip', 'bp', 'usp', 'ep',
]);
const SALT_WORDS = new Set(['hcl', 'hydrochloride', 'monohydrate', 'dihydrate', 'trihydrate', 'anhydrous']);
// Excipients and generic words that would link unrelated products.
const IGNORED = new Set([
  'water', 'water for injection', 'olive oil', 'light liquid paraffin', 'liquid paraffin', 'paraffin',
  'benzyl alcohol', 'methylparaben', 'propylparaben', 'methyl paraben', 'propyl paraben', 'sorbitol', 'sucrose',
  'sugar', 'flavour', 'flavor', 'colour', 'color', 'base', 'excipients', 'excipient', 'preservative', 'qs',
  'vitamin', 'vitamins', 'sodium', 'potassium', 'calcium', 'magnesium', 'ferrous', 'iron', 'zinc', 'oil',
  'available on request please contact for detailed composition information',
]);
// A long first word such as "dexamethasone" also matches on its own, so
// "Dexamethasone Sodium Phosphate" relates to "Dexamethasone Injection".
const MIN_STEM_LENGTH = 7;

/** Lower case, accents and punctuation removed, single spaces: "L-Lysine HCl" becomes "l lysine hcl". */
export function normalizeMoleculeText(value: string): string {
  return decodeProductText(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/(?<!\d)\.|\.(?!\d)/g, '') // "I.P." becomes "ip"; "7.5%" keeps its point
    .replace(/[^a-z0-9%.]+/g, ' ')
    .trim();
}

const isStopWord = (word: string) => /^\d/.test(word) || word.includes('%') || ['in', 'per', 'with', 'w', 'v'].includes(word);
const isTrailingWord = (word: string) => FORM_WORDS.has(word) || SALT_WORDS.has(word);

/**
 * The molecule part of one ingredient: words up to its strength or vehicle
 * ("Frusemide 20mg in 2ml" gives "Frusemide"), without dosage-form words.
 * Returns the normalized key and the same words as printed.
 */
function moleculePhrase(part: string): { key: string; label: string } {
  const printed = part.replace(/\(.*?\)/g, ' ').split(/\s+/).filter(Boolean);
  const keyWords: string[] = [];
  const labelWords: string[] = [];
  for (const word of printed) {
    const normalized = normalizeMoleculeText(word).split(' ').filter(Boolean);
    if (!normalized.length) continue;
    if (isStopWord(normalized[0])) break;
    keyWords.push(...normalized);
    labelWords.push(word);
  }
  while (keyWords.length && isTrailingWord(keyWords[keyWords.length - 1])) {
    keyWords.pop();
    if (labelWords.length > 1) labelWords.pop();
  }
  const kept = keyWords.filter(word => !FORM_WORDS.has(word));
  return { key: kept.join(' '), label: labelWords.filter(word => !FORM_WORDS.has(normalizeMoleculeText(word))).join(' ') };
}

function titleCase(phrase: string): string {
  return phrase.replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

/**
 * The molecules a product contains, read from its composition, or from its name
 * when no composition is stored. Each comes with its display label.
 */
export function extractMolecules(product: Pick<RelatedCandidate, 'name' | 'composition'>): { key: string; label: string }[] {
  const composition = product.composition && !/^available on request/i.test(product.composition.trim())
    ? product.composition
    : '';
  const source = composition || product.name;
  const molecules = new Map<string, string>();

  for (const part of decodeProductText(source).split(/[,;+&/]|\band\b|\bwith\b/i)) {
    const { key, label } = moleculePhrase(part);
    if (key.length < 4 || IGNORED.has(key) || molecules.has(key)) continue;
    molecules.set(key, /[a-z]/.test(label) ? label : titleCase(key));
  }
  return Array.from(molecules, ([key, label]) => ({ key, label }));
}

function containsPhrase(haystack: string, phrase: string): boolean {
  return ` ${haystack} `.includes(` ${phrase} `);
}

/** The label to show when `text` contains the molecule, or null. */
function sharedMoleculeLabel(text: string, molecule: { key: string; label: string }): string | null {
  if (containsPhrase(text, molecule.key)) return molecule.label;
  const stem = molecule.key.split(' ')[0];
  if (stem.length >= MIN_STEM_LENGTH && !IGNORED.has(stem) && containsPhrase(text, stem)) {
    return molecule.label.split(/\s+/)[0];
  }
  return null;
}

/**
 * Ranks other products by how closely they relate to `current`: each shared
 * molecule counts for more than a shared category. Skips the product itself and
 * its linked sizes, which the page already lists.
 */
export function rankRelatedProducts<T extends RelatedCandidate>(
  current: RelatedCandidate,
  candidates: T[],
  limit = 4,
): RelatedMatch<T>[] {
  const molecules = extractMolecules(current);
  const category = normalizeMoleculeText(current.category);
  const seen = new Set<string>([current.id]);

  const matches: (RelatedMatch<T> & { score: number; order: number })[] = [];
  candidates.forEach((candidate, order) => {
    if (seen.has(candidate.id)) return;
    seen.add(candidate.id);
    if (current.sizeGroup && candidate.sizeGroup === current.sizeGroup) return;
    if (normalizeMoleculeText(candidate.name) === normalizeMoleculeText(current.name)) return;

    const text = normalizeMoleculeText(`${candidate.name} ${candidate.composition || ''}`);
    const sharedMolecules = molecules
      .map(molecule => sharedMoleculeLabel(text, molecule))
      .filter((label): label is string => Boolean(label));
    const sameCategory = Boolean(category) && normalizeMoleculeText(candidate.category) === category;
    const score = sharedMolecules.length * 3 + (sameCategory ? 1 : 0);
    if (score > 0) matches.push({ product: candidate, sharedMolecules, sameCategory, score, order });
  });

  return matches
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map(({ product, sharedMolecules, sameCategory }) => ({ product, sharedMolecules, sameCategory }));
}

/** One line saying why a product is listed: "Also contains Ondansetron" or "Also in Antiemetics". */
export function relatedReason(match: Pick<RelatedMatch<RelatedCandidate>, 'sharedMolecules' | 'sameCategory'>, category: string): string {
  if (match.sharedMolecules.length) return `Also contains ${match.sharedMolecules.join(', ')}`;
  return match.sameCategory ? `Also in ${decodeProductText(category)}` : '';
}
