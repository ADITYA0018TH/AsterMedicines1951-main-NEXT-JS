/**
 * Rule-based order reader — works without any AI key.
 *
 * Reads WhatsApp-style order text, one product per line, e.g.
 *   "A-Dexa 5000"
 *   "Pipzact 4.5g - 2000 vials @85"
 *   "2. Randoc 2ml x 3000 rate 5"
 *   "३००० M Vital"
 * and returns { rawName, qty, rate } per line. Strength numbers such as
 * 4.5g / 2ml / 500mg stay part of the product name and are never read as qty.
 */
import { similarityScore } from '@/lib/fuzzyMatch';

export interface ExtractedItem {
  rawName: string;
  qty: number;
  rate?: number;
}

export interface MatchableProduct {
  id: string;
  name: string;
  price?: number;
}

export interface ProductMatchResult {
  product: MatchableProduct | null;
  score: number;
}

const DEVANAGARI_DIGITS = '०१२३४५६७८९';

const STRENGTH_UNITS = '(?:mg|mcg|µg|gm|g|kg|ml|l|iu|%|w\\/v|w\\/w)';
const QTY_UNITS =
  '(?:pcs?|pieces?|nos?\\.?|numbers?|vials?|amps?|ampoules?|ampules?|inj(?:ections?)?|box(?:es)?|boxes|cartons?|ctns?|strips?|bottles?|btls?|tabs?|tablets?|caps?|capsules?|pkts?|packets?|packs?|units?|qty|dozens?|doz)';

const NUM = '\\d+(?:[.,]\\d+)*';

/** Lines that are chat noise rather than order items. */
const NOISE_LINE =
  /^(?:(?:hi+|hello|hey|good|morning|evening|afternoon|namaste|sir|ji|ok(?:ay)?|thanks?|thank|you|thnx|pls|please|plz|kindly|order|new|urgent|regards|dear|asap|send|the|below|following|items?|list|bhej(?:o|dena|na)?|do|dijiye|jaldi)[\s.!,:-]*)+$/i;

export function normalizeDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}

function toNumber(raw: string): number {
  // "5,000" → 5000 ; "4.5" → 4.5 ; "1,20,000" → 120000
  const cleaned = raw.replace(/,(?=\d{2,3}\b)/g, '');
  const n = Number.parseFloat(cleaned.replace(/,/g, '.'));
  return Number.isFinite(n) ? n : NaN;
}

/** Parse a whole message into order items. */
export function parseOrderText(text: string): ExtractedItem[] {
  const lines = normalizeDigits(text)
    .replace(/\r/g, '')
    // WhatsApp exports sometimes put several items on one line separated by ";" or " , "
    .split(/\n|;|\s\|\s/)
    .map((line) => line.trim())
    .filter(Boolean);

  const items: ExtractedItem[] = [];
  for (const line of lines) {
    const item = parseOrderLine(line);
    if (item) items.push(item);
  }
  return items;
}

/** Parse a single line. Returns null for greetings / lines without a product. */
export function parseOrderLine(input: string): ExtractedItem | null {
  let line = normalizeDigits(input)
    // WhatsApp export prefix: "10/12/26, 9:41 am - Party Name: "
    .replace(/^\[?\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?\]?\s*[-–]?\s*[^:]{1,60}:\s*/i, '')
    // list numbering / bullets: "1.", "1)", "-", "*", "•"
    .replace(/^\s*(?:\d{1,3}\s*[.)]\s+|[-*•●▪➤]\s*)/, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!line || NOISE_LINE.test(line)) return null;
  if (!/[a-zऀ-ॿ]/i.test(line)) return null; // needs some product text

  // 1. Rate: "@85", "@ ₹85", "rate 85", "rs 85", "₹85", "85/-"
  let rate: number | undefined;
  const ratePatterns = [
    new RegExp(`@\\s*(?:rs\\.?|₹|inr)?\\s*(${NUM})(?:\\s*/-)?`, 'i'),
    new RegExp(`\\b(?:rate|r\\.|price)\\s*[:=-]?\\s*(?:rs\\.?|₹|inr)?\\s*(${NUM})(?:\\s*/-)?`, 'i'),
    new RegExp(`(?:rs\\.?|₹|inr)\\s*(${NUM})(?:\\s*/-)?`, 'i'),
    new RegExp(`(${NUM})\\s*/-`, 'i'),
  ];
  for (const pattern of ratePatterns) {
    const m = line.match(pattern);
    if (m) {
      rate = toNumber(m[1]);
      line = line.replace(m[0], ' ');
      break;
    }
  }

  // 2. Quantity, most explicit form first.
  let qty: number | undefined;
  const qtyPatterns = [
    // "qty 500", "qty: 500", "quantity-500"
    new RegExp(`\\b(?:qty|quantity|qnty)\\s*[:=-]?\\s*(${NUM})`, 'i'),
    // "x 3000", "* 3000", "× 3000"
    new RegExp(`(?:^|\\s)[x×*]\\s*(${NUM})\\b`, 'i'),
    // "3000 x" at start: "3000 x Randoc"
    new RegExp(`^(${NUM})\\s*[x×*]\\s`, 'i'),
    // "2000 vials", "500 box"
    new RegExp(`(${NUM})\\s*${QTY_UNITS}\\b`, 'i'),
  ];
  for (const pattern of qtyPatterns) {
    const m = line.match(pattern);
    if (m) {
      qty = toNumber(m[1]);
      line = line.replace(m[0], ' ');
      break;
    }
  }

  if (qty === undefined) {
    // Fall back to a standalone number that is NOT a strength (4.5g, 2ml, 500mg).
    const standalone = new RegExp(`(?:^|[\\s:=-])(${NUM})(?!\\s*${STRENGTH_UNITS}\\b)(?![\\w.])`, 'gi');
    const candidates = [...line.matchAll(standalone)];
    if (candidates.length > 0) {
      // Prefer the last number ("A-Dexa 5000"), unless the line starts with one ("5000 A-Dexa").
      const startsWithNumber = new RegExp(`^${NUM}\\s`).test(line);
      const chosen = startsWithNumber ? candidates[0] : candidates[candidates.length - 1];
      qty = toNumber(chosen[1]);
      const idx = chosen.index ?? 0;
      line = line.slice(0, idx) + ' ' + line.slice(idx + chosen[0].length);
    }
  }

  const rawName = line
    .replace(/\b(?:rate|qty|quantity|rs\.?|nos?|pcs?)\b/gi, ' ')
    .replace(/[@:=]+/g, ' ')
    .replace(/(^[\s,.\-–]+)|([\s,.\-–]+$)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!rawName || !/[a-zऀ-ॿ]/i.test(rawName)) return null;
  // A line with no number at all and only 1–2 words is usually chat ("send fast", "ok sir").
  if (qty === undefined && rate === undefined && rawName.split(' ').length <= 2 && rawName.length < 4) return null;

  return {
    rawName,
    qty: qty !== undefined && Number.isFinite(qty) ? qty : 0,
    rate: rate !== undefined && Number.isFinite(rate) ? rate : undefined,
  };
}

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b(?:inj(?:ection)?|tab(?:let)?s?|cap(?:sule)?s?|syp|syrup)\b\.?/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/** Find the best product for a name as written by the party. */
export function matchProduct(rawName: string, products: MatchableProduct[]): ProductMatchResult {
  const raw = normalizeName(rawName);
  if (!raw) return { product: null, score: 0 };

  let best: ProductMatchResult = { product: null, score: 0 };
  for (const product of products) {
    const name = normalizeName(product.name);
    if (!name) continue;

    let score = similarityScore(raw, name);
    // "Pipzact" vs "Pipzact 4.5g" — one name contains the other
    if (name.startsWith(raw) || raw.startsWith(name)) {
      const shorter = Math.min(raw.length, name.length);
      if (shorter >= 4) score = Math.max(score, 0.75 + 0.25 * (shorter / Math.max(raw.length, name.length)));
    } else if (name.includes(raw) || raw.includes(name)) {
      const shorter = Math.min(raw.length, name.length);
      if (shorter >= 4) score = Math.max(score, 0.7);
    }

    if (score > best.score) best = { product, score: Math.min(score, 1) };
  }

  return best.score >= 0.5 ? best : { product: null, score: best.score };
}
