import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { authOptions } from '@/lib/authOptions';
import connectDB from '@/lib/db';
import Order, { ORDER_STATUSES } from '@/models/Order';
import { createOrderFromMessage } from '@/lib/orderProcessing';
import { escapeRegex, isValidObjectId, sanitizeSearchTerm, toSafeInt } from '@/lib/inputSecurity';

export const runtime = 'nodejs';

const MAX_IMAGE_BASE64 = 6 * 1024 * 1024; // ~4.5 MB image

const createSchema = z
  .object({
    text: z.string().max(10000).optional(),
    imageBase64: z.string().max(MAX_IMAGE_BASE64).optional(),
    imageMimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']).optional(),
    partyId: z.string().refine(isValidObjectId, 'Invalid party').optional(),
    partyName: z.string().max(150).optional(),
    mobileNumber: z.string().max(20).optional(),
    notes: z.string().max(1000).optional(),
  })
  .refine((d) => (d.text && d.text.trim()) || d.imageBase64, 'Order text or photo is required')
  .refine((d) => d.partyId || d.partyName || d.mobileNumber, 'Select a party or enter a name / mobile');

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const page = toSafeInt(searchParams.get('page'), 1, 1, 10000);
    const limit = toSafeInt(searchParams.get('limit'), 50, 1, 500);
    const status = sanitizeSearchTerm(searchParams.get('status') || 'All', 40);
    const search = sanitizeSearchTerm(searchParams.get('search') || '', 100);
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    const query: Record<string, unknown> = {};
    if (status !== 'All') {
      if (!(ORDER_STATUSES as readonly string[]).includes(status)) {
        return NextResponse.json({ message: 'Invalid status filter' }, { status: 400 });
      }
      query.status = status;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      query.$or = [{ partyName: rx }, { orderNumber: rx }, { 'items.productName': rx }, { 'items.rawName': rx }];
    }
    const createdAt: Record<string, Date> = {};
    // Dates come as YYYY-MM-DD in India time.
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) createdAt.$gte = new Date(`${from}T00:00:00+05:30`);
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) createdAt.$lte = new Date(`${to}T23:59:59.999+05:30`);
    if (Object.keys(createdAt).length) query.createdAt = createdAt;

    const [orders, total, statusCounts] = await Promise.all([
      Order.find(query, { duplicateKey: 0 }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Order.countDocuments(query),
      Order.aggregate([
        { $match: query.createdAt ? { createdAt: query.createdAt } : {} },
        { $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$totalAmount' } } },
      ]),
    ]);

    return NextResponse.json({
      orders,
      statusCounts,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return NextResponse.json({ message: 'Error fetching orders' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message || 'Invalid order' }, { status: 400 });
    }
    const d = parsed.data;

    const order = await createOrderFromMessage({
      source: 'manual',
      text: d.text?.trim() || undefined,
      image: d.imageBase64 ? { base64: d.imageBase64, mimeType: d.imageMimeType || 'image/jpeg' } : undefined,
      partyId: d.partyId,
      partyName: d.partyName?.trim(),
      mobileNumber: d.mobileNumber,
      notes: d.notes,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    console.error('Error creating order:', error);
    return NextResponse.json({ message: 'Error creating order' }, { status: 500 });
  }
}
