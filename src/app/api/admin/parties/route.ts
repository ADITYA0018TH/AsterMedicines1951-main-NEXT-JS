import { NextResponse } from 'next/server';
import { z } from 'zod';
import connectDB from '@/lib/db';
import { requireAdmin } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import Party from '@/models/Party';
import { loadMatchableProducts, normalizeMobile } from '@/lib/orderProcessing';
import { escapeRegex, isValidObjectId, sanitizeSearchTerm, sanitizeTextForStorage } from '@/lib/inputSecurity';

export const runtime = 'nodejs';

const rateSchema = z.object({
  productId: z.string().max(160),
  rate: z.number().min(0).max(10_000_000),
});

const partyFields = {
  name: z.string().trim().min(1, 'Party name is required').max(150),
  mobileNumber: z
    .string()
    .max(20)
    .transform(normalizeMobile)
    .refine((m) => /^\d{11,15}$/.test(m), 'Enter a valid mobile number (10 digits, or with country code)'),
  city: z.string().trim().max(100).optional(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .max(20)
    .refine((g) => !g || /^[0-9A-Z]{15}$/.test(g), 'GSTIN must be 15 letters/digits')
    .optional(),
  approvedRates: z.array(rateSchema).max(500).optional(),
  notes: z.string().max(2000).optional(),
  active: z.boolean().optional(),
};

const createSchema = z.object(partyFields);
const updateSchema = z
  .object({ id: z.string().refine(isValidObjectId, 'Invalid party id') })
  .extend(Object.fromEntries(Object.entries(partyFields).map(([k, v]) => [k, v.optional()])) as {
    [K in keyof typeof partyFields]: z.ZodOptional<(typeof partyFields)[K]>;
  });

/** Attach product names and drop rates for products that no longer exist. */
async function resolveRates(rates: Array<{ productId: string; rate: number }> | undefined) {
  if (!rates) return undefined;
  const products = await loadMatchableProducts();
  const byId = new Map(products.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const resolved: Array<{ productId: string; productName: string; rate: number }> = [];
  const unknown: string[] = [];
  for (const r of rates) {
    const product = byId.get(r.productId);
    if (!product) {
      unknown.push(r.productId);
      continue;
    }
    if (seen.has(product.id)) continue;
    seen.add(product.id);
    resolved.push({ productId: product.id, productName: product.name, rate: r.rate });
  }
  return { resolved, unknown };
}

function isDuplicateKeyError(error: unknown) {
  return (error as { code?: number }).code === 11000;
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const search = sanitizeSearchTerm(searchParams.get('search') || '', 100);
    const includeInactive = searchParams.get('includeInactive') === 'true';

    const query: Record<string, unknown> = includeInactive ? {} : { active: true };
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      query.$or = [{ name: rx }, { mobileNumber: rx }, { city: rx }];
    }

    const parties = await Party.find(query).sort({ name: 1 }).limit(1000).lean();
    return NextResponse.json({ parties });
  } catch (error) {
    console.error('Error fetching parties:', error);
    return NextResponse.json({ message: 'Error fetching parties' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message || 'Invalid party' }, { status: 400 });
    }
    const d = parsed.data;

    await connectDB();
    const rates = await resolveRates(d.approvedRates);
    const party = await Party.create({
      name: d.name,
      mobileNumber: d.mobileNumber,
      city: d.city || undefined,
      gstin: d.gstin || undefined,
      approvedRates: rates?.resolved ?? [],
      notes: d.notes ? sanitizeTextForStorage(d.notes, 2000) : undefined,
      active: d.active ?? true,
    });

    await logAudit({
      action: 'party.create',
      summary: `Added party ${party.name} (${party.mobileNumber})`,
      entity: 'Party',
      entityId: String(party._id),
      performedBy: auth.session.user.email || auth.session.user.id,
    });

    return NextResponse.json({ party, unknownProducts: rates?.unknown ?? [] }, { status: 201 });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ message: 'A party with this mobile number already exists' }, { status: 409 });
    }
    console.error('Error creating party:', error);
    return NextResponse.json({ message: 'Error creating party' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    const parsed = updateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message || 'Invalid party' }, { status: 400 });
    }
    const { id, approvedRates, notes, ...rest } = parsed.data;

    await connectDB();
    const update: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(rest)) if (value !== undefined) update[key] = value;
    if (notes !== undefined) update.notes = sanitizeTextForStorage(notes, 2000);
    const rates = await resolveRates(approvedRates);
    if (rates) update.approvedRates = rates.resolved;

    const party = await Party.findByIdAndUpdate(id, update, { new: true, runValidators: true });
    if (!party) return NextResponse.json({ message: 'Party not found' }, { status: 404 });

    await logAudit({
      action: 'party.update',
      summary: `Updated party ${party.name}`,
      entity: 'Party',
      entityId: id,
      diff: { fields: Object.keys(update) },
      performedBy: auth.session.user.email || auth.session.user.id,
    });

    return NextResponse.json({ party, unknownProducts: rates?.unknown ?? [] });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ message: 'A party with this mobile number already exists' }, { status: 409 });
    }
    console.error('Error updating party:', error);
    return NextResponse.json({ message: 'Error updating party' }, { status: 500 });
  }
}
