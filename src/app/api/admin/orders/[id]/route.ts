import { NextResponse } from 'next/server';
import { z } from 'zod';
import connectDB from '@/lib/db';
import { canApproveRates, requireAdmin } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import Order, { type IOrderItem, type OrderStatus } from '@/models/Order';
import Party, { type IParty } from '@/models/Party';
import {
  approvalBlockers,
  BLOCKING_FLAGS,
  buildDuplicateKey,
  computeTotals,
  loadMatchableProducts,
  repriceEditedItems,
} from '@/lib/orderProcessing';
import { isValidObjectId, sanitizeTextForStorage } from '@/lib/inputSecurity';
import { deleteOrderImage, withImageUrl } from '@/lib/orderImages';

export const runtime = 'nodejs';

const itemSchema = z.object({
  rawName: z.string().trim().min(1).max(300),
  productId: z.string().max(160).optional(),
  qty: z.number().min(0).max(10_000_000),
  rate: z.number().min(0).max(10_000_000).optional(),
});

const patchSchema = z
  .object({
    action: z.enum(['approve', 'reject', 'dispatch', 'reopen']).optional(),
    items: z.array(itemSchema).max(200).optional(),
    /** null clears the party */
    partyId: z.string().refine(isValidObjectId, 'Invalid party').nullable().optional(),
    notes: z.string().max(2000).optional(),
  })
  .refine((d) => d.action || d.items || d.partyId !== undefined || d.notes !== undefined, 'Nothing to update');

type Params = { params: Promise<{ id: string }> };

/** Status for an order whose items were just edited (never auto-approves). */
function statusAfterEdit(items: IOrderItem[], hasParty: boolean): OrderStatus {
  if (!hasParty || approvalBlockers(items).length) return 'Review Pending';
  if (items.some((i) => i.flags.includes('below-approved-rate'))) return 'Rate Approval Pending';
  return 'Review Pending';
}

export async function GET(_request: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const { id } = await params;
  if (!isValidObjectId(id)) return NextResponse.json({ message: 'Invalid order id' }, { status: 400 });

  await connectDB();
  const order = await Order.findById(id, { duplicateKey: 0 }).lean();
  if (!order) return NextResponse.json({ message: 'Order not found' }, { status: 404 });
  return NextResponse.json({ order: withImageUrl(order as { imagePublicId?: string }) });
}

export async function PATCH(request: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const admin = auth.session.user.email || auth.session.user.id;

  const { id } = await params;
  if (!isValidObjectId(id)) return NextResponse.json({ message: 'Invalid order id' }, { status: 400 });

  try {
    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message || 'Invalid update' }, { status: 400 });
    }
    const d = parsed.data;

    await connectDB();
    const order = await Order.findById(id);
    if (!order) return NextResponse.json({ message: 'Order not found' }, { status: 404 });

    const before = { status: order.status, totalAmount: order.totalAmount, partyName: order.partyName };
    const editsContent = Boolean(d.items) || d.partyId !== undefined;

    if (order.status === 'Dispatched' && (editsContent || (d.action && d.action !== 'reopen'))) {
      return NextResponse.json({ message: 'Dispatched orders cannot be changed. Reopen it first.' }, { status: 409 });
    }

    // Party change
    let party: IParty | null = order.partyId ? await Party.findById(order.partyId) : null;
    if (d.partyId !== undefined) {
      if (d.partyId === null) {
        party = null;
        order.partyId = undefined;
      } else {
        party = await Party.findById(d.partyId);
        if (!party) return NextResponse.json({ message: 'Party not found' }, { status: 404 });
        order.partyId = String(party._id);
        order.partyName = party.name;
        order.mobileNumber = party.mobileNumber;
      }
    }

    // Items edit (or party change → approved rates may differ)
    if (editsContent) {
      const products = await loadMatchableProducts();
      const edited =
        d.items ??
        order.items.map((i: IOrderItem) => ({ rawName: i.rawName, productId: i.productId, qty: i.qty, rate: i.rate }));
      const items = repriceEditedItems(edited, products, party);
      order.items = items;
      Object.assign(order, computeTotals(items));
      order.duplicateKey = buildDuplicateKey(
        party ? String(party._id) : order.mobileNumber || order.partyName.toLowerCase(),
        items,
        order.createdAt
      );
      if (d.items && order.extractedBy !== 'manual' && order.hasImage) order.extractedBy = 'manual';
      // Any content change voids an earlier approval.
      if (order.status !== 'Rejected') {
        order.status = statusAfterEdit(items, Boolean(party));
        order.approvedBy = undefined;
        order.approvedAt = undefined;
      }
    }

    if (d.notes !== undefined) order.notes = sanitizeTextForStorage(d.notes, 2000) || undefined;

    switch (d.action) {
      case 'approve': {
        if (!order.partyId) {
          return NextResponse.json({ message: 'Pick a party before approving this order' }, { status: 422 });
        }
        const blockers = approvalBlockers(order.items);
        if (blockers.length) {
          return NextResponse.json(
            { message: `Fix these items first (${BLOCKING_FLAGS.join(' / ')})`, blockers },
            { status: 422 }
          );
        }
        const belowRate = order.items.some((i: IOrderItem) => i.flags.includes('below-approved-rate'));
        if (belowRate && !canApproveRates(auth.session)) {
          return NextResponse.json(
            { message: 'This order has items below the approved rate. Only the MD can approve it.' },
            { status: 403 }
          );
        }
        order.status = 'Approved';
        order.approvedBy = admin;
        order.approvedAt = new Date();
        break;
      }
      case 'reject':
        order.status = 'Rejected';
        order.approvedBy = undefined;
        order.approvedAt = undefined;
        break;
      case 'dispatch':
        if (order.status !== 'Approved') {
          return NextResponse.json({ message: 'Only approved orders can be dispatched' }, { status: 409 });
        }
        order.status = 'Dispatched';
        break;
      case 'reopen':
        order.status = statusAfterEdit(order.items, Boolean(order.partyId));
        order.approvedBy = undefined;
        order.approvedAt = undefined;
        break;
    }

    await order.save();

    await logAudit({
      action: 'order.update',
      summary: `Order ${order.orderNumber}: ${d.action ?? 'edited'} (${before.status} → ${order.status})`,
      entity: 'Order',
      entityId: String(order._id),
      diff: { before, after: { status: order.status, totalAmount: order.totalAmount, partyName: order.partyName } },
      performedBy: admin,
    });

    const result = order.toObject();
    delete (result as { duplicateKey?: string }).duplicateKey;
    return NextResponse.json({ order: withImageUrl(result) });
  } catch (error) {
    console.error('Error updating order:', error);
    return NextResponse.json({ message: 'Error updating order' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const admin = auth.session.user.email || auth.session.user.id;

  const { id } = await params;
  if (!isValidObjectId(id)) return NextResponse.json({ message: 'Invalid order id' }, { status: 400 });

  try {
    await connectDB();
    const order = await Order.findById(id, { orderNumber: 1, status: 1, partyName: 1, totalAmount: 1, imagePublicId: 1 });
    if (!order) return NextResponse.json({ message: 'Order not found' }, { status: 404 });
    if (order.status === 'Dispatched') {
      return NextResponse.json({ message: 'Dispatched orders cannot be deleted' }, { status: 409 });
    }
    await order.deleteOne();
    await deleteOrderImage(order.imagePublicId);

    await logAudit({
      action: 'order.delete',
      summary: `Deleted order ${order.orderNumber} (${order.partyName}, ${order.status})`,
      entity: 'Order',
      entityId: id,
      diff: { status: order.status, totalAmount: order.totalAmount },
      performedBy: admin,
    });

    return NextResponse.json({ message: 'Order deleted' });
  } catch (error) {
    console.error('Error deleting order:', error);
    return NextResponse.json({ message: 'Error deleting order' }, { status: 500 });
  }
}
