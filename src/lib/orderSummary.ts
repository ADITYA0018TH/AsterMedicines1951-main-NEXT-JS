import { ORDER_STATUSES, type OrderStatus } from '@/models/Order';

export interface SummaryOrder {
  orderNumber: string;
  partyName: string;
  status: OrderStatus;
  totalQty: number;
  totalAmount: number;
}

export interface OrderSummaryInput {
  /** Calendar day in India, YYYY-MM-DD */
  day: string;
  /** Orders created on that day */
  orders: SummaryOrder[];
  /** All orders still waiting for a decision, any day */
  openReview: number;
  openRateApproval: number;
  adminUrl: string;
}

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

export function buildOrderSummary(input: OrderSummaryInput) {
  const { day, orders, openReview, openRateApproval, adminUrl } = input;

  const byStatus = new Map<OrderStatus, { count: number; amount: number }>();
  for (const s of ORDER_STATUSES) byStatus.set(s, { count: 0, amount: 0 });
  for (const o of orders) {
    const row = byStatus.get(o.status)!;
    row.count += 1;
    row.amount += o.totalAmount || 0;
  }

  const totalAmount = orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const totalQty = orders.reduce((sum, o) => sum + (o.totalQty || 0), 0);

  const byParty = new Map<string, { count: number; amount: number }>();
  for (const o of orders) {
    const row = byParty.get(o.partyName) ?? { count: 0, amount: 0 };
    row.count += 1;
    row.amount += o.totalAmount || 0;
    byParty.set(o.partyName, row);
  }
  const topParties = [...byParty.entries()].sort((a, b) => b[1].amount - a[1].amount).slice(0, 10);

  const [y, m, d] = day.split('-');
  const dayLabel = `${d}-${m}-${y}`;
  const waiting = openReview + openRateApproval;
  const subject = `Aster orders ${dayLabel}: ${orders.length} received, ${inr(totalAmount)}${waiting ? `, ${waiting} waiting` : ''}`;

  const statusLines = ORDER_STATUSES.filter((s) => byStatus.get(s)!.count > 0).map(
    (s) => `${s}: ${byStatus.get(s)!.count} (${inr(byStatus.get(s)!.amount)})`
  );

  const text = [
    `Orders on ${dayLabel}`,
    `Received: ${orders.length} · Qty ${totalQty.toLocaleString('en-IN')} · ${inr(totalAmount)}`,
    ...statusLines,
    '',
    `Waiting now (all days): ${openReview} review, ${openRateApproval} rate approval`,
    '',
    ...(topParties.length ? ['Top parties:', ...topParties.map(([name, r]) => `- ${name}: ${r.count} order(s), ${inr(r.amount)}`)] : []),
    '',
    adminUrl,
  ].join('\n');

  const td = 'padding:6px 10px;border-bottom:1px solid #eee;';
  const html = `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#111;background:#f4f4f5;margin:0;padding:24px;">
<div style="max-width:560px;margin:auto;background:#fff;border-radius:8px;padding:24px;">
<h2 style="margin:0 0 4px;">Orders on ${dayLabel}</h2>
<p style="margin:0 0 16px;color:#555;">${orders.length} received · Qty ${totalQty.toLocaleString('en-IN')} · <b>${inr(totalAmount)}</b></p>
${
  statusLines.length
    ? `<table style="border-collapse:collapse;width:100%;margin-bottom:16px;">${ORDER_STATUSES.filter((s) => byStatus.get(s)!.count > 0)
        .map((s) => `<tr><td style="${td}">${s}</td><td style="${td}text-align:right;">${byStatus.get(s)!.count}</td><td style="${td}text-align:right;">${inr(byStatus.get(s)!.amount)}</td></tr>`)
        .join('')}</table>`
    : '<p>No orders today.</p>'
}
<p style="padding:10px;background:${waiting ? '#fff7ed' : '#f0fdf4'};border-radius:6px;">Waiting now (all days): <b>${openReview}</b> review, <b>${openRateApproval}</b> rate approval</p>
${
  topParties.length
    ? `<h3 style="margin:16px 0 6px;">Top parties</h3><table style="border-collapse:collapse;width:100%;">${topParties
        .map(([name, r]) => `<tr><td style="${td}">${esc(name)}</td><td style="${td}text-align:right;">${r.count}</td><td style="${td}text-align:right;">${inr(r.amount)}</td></tr>`)
        .join('')}</table>`
    : ''
}
<p style="margin-top:20px;"><a href="${esc(adminUrl)}" style="background:#f97316;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;">Open orders</a></p>
</div></body></html>`;

  return { subject, text, html, totalAmount, totalQty };
}
