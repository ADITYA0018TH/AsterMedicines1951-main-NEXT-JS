import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import connectDB from '@/lib/db';
import Order from '@/models/Order';
import { buildOrderSummary, type SummaryOrder } from '@/lib/orderSummary';
import { sendPlainEmail } from '@/lib/email';

export const runtime = 'nodejs';

/**
 * Daily WhatsApp-order summary email.
 *
 * Vercel Cron (vercel.json) calls this at 19:00 IST and sends
 * `Authorization: Bearer <CRON_SECRET>`. CRON_SECRET is required: without it
 * the endpoint refuses to run, so nobody can trigger emails.
 *
 * Recipients: ORDER_SUMMARY_TO (comma separated), else ADMIN_EMAIL.
 * Optional ?day=YYYY-MM-DD (India date) to resend an older day.
 */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get('authorization') || '';
  const given = header.startsWith('Bearer ') ? header.slice(7) : request.headers.get('x-cron-secret') || '';
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

function todayInIndia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ message: 'CRON_SECRET is not set' }, { status: 503 });
  }
  if (!authorized(request)) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const recipients = (process.env.ORDER_SUMMARY_TO || process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
  if (recipients.length === 0) {
    return NextResponse.json({ message: 'Set ORDER_SUMMARY_TO or ADMIN_EMAIL' }, { status: 503 });
  }

  const dayParam = new URL(request.url).searchParams.get('day');
  const day = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) ? dayParam : todayInIndia();

  try {
    await connectDB();
    const start = new Date(`${day}T00:00:00+05:30`);
    const end = new Date(`${day}T23:59:59.999+05:30`);

    const [orders, openReview, openRateApproval] = await Promise.all([
      Order.find(
        { createdAt: { $gte: start, $lte: end } },
        { orderNumber: 1, partyName: 1, status: 1, totalQty: 1, totalAmount: 1 }
      ).lean<SummaryOrder[]>(),
      Order.countDocuments({ status: 'Review Pending' }),
      Order.countDocuments({ status: 'Rate Approval Pending' }),
    ]);

    const baseUrl = (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://astermedicines.com').replace(/\/$/, '');
    const summary = buildOrderSummary({ day, orders, openReview, openRateApproval, adminUrl: `${baseUrl}/admin/orders` });

    await sendPlainEmail({ to: recipients, subject: summary.subject, html: summary.html, text: summary.text });

    return NextResponse.json({ day, orders: orders.length, totalAmount: summary.totalAmount, sentTo: recipients.length });
  } catch (error) {
    console.error('[cron] order-summary failed:', error);
    return NextResponse.json({ message: 'Internal error' }, { status: 500 });
  }
}
