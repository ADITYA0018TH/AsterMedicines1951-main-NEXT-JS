import connectDB from '@/lib/db';
import Order, { type IOrderItem, type OrderItemFlag, type OrderSource, type OrderStatus } from '@/models/Order';
import Party, { type IParty } from '@/models/Party';
import Product from '@/models/Product';
import { getPackPages } from '@/lib/productSlug';
import type { ProductPackVariant } from '@/types/product';
import { matchProduct, type ExtractedItem, type MatchableProduct } from '@/lib/orderParser';
import { extractOrderItems, type ExtractionInput } from '@/lib/orderAI';
import { isImageStorageEnabled, uploadOrderImage } from '@/lib/orderImages';

/** Below this match score the admin must confirm the product. */
export const CONFIDENT_MATCH = 0.8;

export function normalizeMobile(value: unknown): string {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

/** Calendar day in India, used for order numbers and duplicate checks. */
export function istDayKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date).replace(/-/g, '');
}

type StoredProduct = { _id: unknown; name: string; price?: number; packVariants?: ProductPackVariant[] };

/** Id of one packing of a product in orders, party rates and exports: "<productId>~<pack size slug>". */
export function packProductId(productId: string, packSlug: string): string {
  return `${productId}~${packSlug}`;
}

/** Every product, plus each of its packings as an item of its own. */
export function toMatchableProducts(products: StoredProduct[]): MatchableProduct[] {
  return products.flatMap((p) => {
    const id = String(p._id);
    return [
      { id, name: p.name, price: p.price },
      ...getPackPages(p.packVariants).map(({ pack, slug }) => ({
        id: packProductId(id, slug),
        name: pack.name?.trim() || `${p.name} ${pack.label.trim()}`,
        price: pack.price ?? p.price,
      })),
    ];
  });
}

export async function loadMatchableProducts(): Promise<MatchableProduct[]> {
  const products = await Product.find({}, { name: 1, price: 1, packVariants: 1 }).lean<StoredProduct[]>();
  return toMatchableProducts(products);
}

/** Turn extracted lines into priced, matched and flagged order items. */
export function buildOrderItems(
  extracted: ExtractedItem[],
  products: MatchableProduct[],
  party?: Pick<IParty, 'approvedRates'> | null
): IOrderItem[] {
  const items: IOrderItem[] = [];

  for (const line of extracted) {
    const { product, score } = matchProduct(line.rawName, products);

    // Chat noise: no qty, no rate and no product match.
    if (!product && !line.qty && line.rate === undefined) continue;

    items.push(priceItem(line, product, score, party));
  }

  return items;
}

/** Flags, approved rate and amount for one line once its product is known. */
export function priceItem(
  line: ExtractedItem,
  product: MatchableProduct | null,
  score: number,
  party?: Pick<IParty, 'approvedRates'> | null
): IOrderItem {
  const flags: OrderItemFlag[] = [];
  if (!product) flags.push('unmatched');
  else if (score < CONFIDENT_MATCH) flags.push('low-confidence');
  if (!line.qty) flags.push('no-qty');

  const partyRate = product ? party?.approvedRates?.find((r) => r.productId === product.id)?.rate : undefined;
  const listPrice = product?.price && product.price > 0 ? product.price : undefined;
  const approvedRate = partyRate ?? listPrice;

  if (line.rate !== undefined && approvedRate !== undefined && line.rate < approvedRate) {
    flags.push('below-approved-rate');
  }
  const effectiveRate = line.rate ?? approvedRate;
  if (effectiveRate === undefined) flags.push('no-rate');

  return {
    rawName: line.rawName,
    productId: product?.id,
    productName: product?.name,
    matchScore: Math.round(score * 100) / 100,
    qty: line.qty,
    rate: line.rate,
    approvedRate,
    amount: Math.round((line.qty || 0) * (effectiveRate || 0) * 100) / 100,
    flags,
  };
}

export interface EditedOrderItem {
  rawName: string;
  /** Product picked by the admin. Omit to fuzzy-match rawName again. */
  productId?: string;
  qty: number;
  rate?: number;
}

/**
 * Re-price items after an admin edit. A product the admin picked counts as a
 * confirmed match (score 1); an unknown productId falls back to fuzzy matching.
 */
export function repriceEditedItems(
  edited: EditedOrderItem[],
  products: MatchableProduct[],
  party?: Pick<IParty, 'approvedRates'> | null
): IOrderItem[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  return edited.map((line) => {
    const picked = line.productId ? byId.get(line.productId) : undefined;
    const { product, score } = picked ? { product: picked, score: 1 } : matchProduct(line.rawName, products);
    return priceItem({ rawName: line.rawName, qty: line.qty, rate: line.rate }, product, score, party);
  });
}

/** Flags that stop an order from being approved until the admin fixes the items. */
export const BLOCKING_FLAGS: OrderItemFlag[] = ['unmatched', 'low-confidence', 'no-qty'];

export function approvalBlockers(items: IOrderItem[]): string[] {
  if (items.length === 0) return ['Order has no items'];
  const problems: string[] = [];
  items.forEach((item, index) => {
    const blocking = item.flags.filter((f) => BLOCKING_FLAGS.includes(f));
    if (blocking.length) problems.push(`Item ${index + 1} (${item.rawName}): ${blocking.join(', ')}`);
  });
  return problems;
}

export function decideStatus(items: IOrderItem[], opts: { needsReview?: boolean } = {}): OrderStatus {
  const needsReview =
    opts.needsReview ||
    items.length === 0 ||
    items.some((i) => i.flags.some((f) => f === 'unmatched' || f === 'low-confidence' || f === 'no-qty'));
  if (needsReview) return 'Review Pending';
  if (items.some((i) => i.flags.includes('below-approved-rate'))) return 'Rate Approval Pending';
  return process.env.ORDER_AUTO_APPROVE === 'true' ? 'Approved' : 'Review Pending';
}

export function computeTotals(items: IOrderItem[]) {
  return {
    totalQty: items.reduce((sum, i) => sum + (i.qty || 0), 0),
    totalAmount: Math.round(items.reduce((sum, i) => sum + (i.amount || 0), 0) * 100) / 100,
  };
}

export function buildDuplicateKey(partyKey: string, items: IOrderItem[], date = new Date()): string {
  const body = items
    .map((i) => `${i.productId || i.rawName.toLowerCase()}:${i.qty}`)
    .sort()
    .join('|');
  return `${partyKey}#${istDayKey(date)}#${body}`;
}

async function nextOrderNumber(): Promise<string> {
  const day = istDayKey();
  const prefix = `AO-${day.slice(2)}-`;
  const last = await Order.findOne({ orderNumber: { $regex: `^${prefix}` } }, { orderNumber: 1 })
    .sort({ orderNumber: -1 })
    .lean<{ orderNumber: string }>();
  const lastSeq = last ? Number.parseInt(last.orderNumber.slice(prefix.length), 10) || 0 : 0;
  return `${prefix}${String(lastSeq + 1).padStart(3, '0')}`;
}

export interface CreateOrderInput extends ExtractionInput {
  source: OrderSource;
  partyId?: string;
  partyName?: string;
  mobileNumber?: string;
  whatsappMessageId?: string;
  notes?: string;
}

/** Read, match, price and save one incoming order. */
export async function createOrderFromMessage(input: CreateOrderInput) {
  await connectDB();

  const mobile = input.mobileNumber ? normalizeMobile(input.mobileNumber) : undefined;
  let party: IParty | null = null;
  if (input.partyId) party = await Party.findById(input.partyId);
  if (!party && mobile) party = await Party.findOne({ mobileNumber: mobile });

  const products = await loadMatchableProducts();
  const extraction = await extractOrderItems({ ...input, productNames: products.map((p) => p.name) });
  const items = buildOrderItems(extraction.items, products, party);
  const partyName = party?.name || input.partyName || (mobile ? `Unknown (${mobile})` : 'Unknown party');
  const duplicateKey = buildDuplicateKey(party ? String(party._id) : mobile || partyName.toLowerCase(), items);

  const duplicate =
    items.length > 0
      ? await Order.findOne({ duplicateKey, status: { $ne: 'Rejected' } }, { orderNumber: 1 }).lean<{ orderNumber: string }>()
      : null;

  let imagePublicId: string | undefined;
  let imageWarning = '';
  if (input.image) {
    if (!isImageStorageEnabled()) {
      imageWarning = 'Photo not stored (Cloudinary not configured)';
    } else {
      try {
        imagePublicId = await uploadOrderImage(input.image.base64, input.image.mimeType);
      } catch (error) {
        console.error('Order photo upload failed:', error);
        imageWarning = 'Photo upload failed - check the original on WhatsApp';
      }
    }
  }

  const notes = [input.notes, extraction.warning, imageWarning, duplicate ? `Possible duplicate of ${duplicate.orderNumber}` : '', !party ? 'Party not in Party Master' : '']
    .filter(Boolean)
    .join(' · ');

  const status = decideStatus(items, {
    // Photos and new parties always get a human look while the system is new.
    needsReview: Boolean(duplicate) || !party || Boolean(input.image) || extraction.extractedBy === 'manual',
  });

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await Order.create({
        orderNumber: await nextOrderNumber(),
        partyId: party ? String(party._id) : undefined,
        partyName,
        mobileNumber: mobile,
        source: input.source,
        extractedBy: extraction.extractedBy,
        rawText: input.text?.slice(0, 10000),
        hasImage: Boolean(input.image),
        imagePublicId,
        whatsappMessageId: input.whatsappMessageId,
        items,
        ...computeTotals(items),
        status,
        duplicateKey,
        possibleDuplicateOf: duplicate?.orderNumber,
        notes: notes.slice(0, 2000) || undefined,
      });
    } catch (error) {
      // Two orders saved at the same moment can race for the same number.
      if ((error as { code?: number }).code === 11000 && attempt < 2) continue;
      throw error;
    }
  }
  throw new Error('Could not allocate order number');
}
