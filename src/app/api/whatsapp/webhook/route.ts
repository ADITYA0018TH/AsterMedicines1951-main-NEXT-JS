import crypto from 'crypto';
import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Order from '@/models/Order';
import { createOrderFromMessage } from '@/lib/orderProcessing';
import { tokenForPhoneNumber } from '@/lib/whatsappConnection';
import {
  downloadMedia,
  isOrderMedia,
  isWhatsAppConfigured,
  markRead,
  parseWebhook,
  sendText,
  verifySignature,
  type IncomingMessage,
} from '@/lib/whatsapp';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** Meta calls this once with a challenge when the webhook URL is saved. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const expected = process.env.WHATSAPP_VERIFY_TOKEN || '';
  const given = params.get('hub.verify_token') || '';
  const ok =
    params.get('hub.mode') === 'subscribe' &&
    expected.length > 0 &&
    given.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return new NextResponse('Forbidden', { status: 403 });
  return new NextResponse(params.get('hub.challenge') || '', { status: 200, headers: { 'Content-Type': 'text/plain' } });
}

export async function POST(request: Request) {
  if (!isWhatsAppConfigured()) return new NextResponse('Not configured', { status: 503 });

  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get('x-hub-signature-256'), process.env.WHATSAPP_APP_SECRET || '')) {
    return new NextResponse('Bad signature', { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new NextResponse('Bad JSON', { status: 400 });
  }

  const messages = parseWebhook(payload);
  if (messages.length > 0) await connectDB();
  for (const msg of messages) {
    try {
      await handleMessage(msg);
    } catch (error) {
      // Answer 200 anyway: Meta retries failures and the order would be read again.
      console.error('WhatsApp order failed:', msg.id, error);
    }
  }
  return NextResponse.json({ ok: true });
}

async function reply(token: string, msg: IncomingMessage, body: string) {
  try {
    await sendText(token, msg.phoneNumberId, msg.from, body);
  } catch (error) {
    console.error('WhatsApp reply failed:', error);
  }
}

async function handleMessage(msg: IncomingMessage) {
  // Meta can deliver the same message more than once.
  if (await Order.exists({ whatsappMessageId: msg.id })) return;
  const token = await tokenForPhoneNumber(msg.phoneNumberId);
  if (!token) {
    console.error('No WhatsApp token for phone number', msg.phoneNumberId);
    return;
  }
  markRead(token, msg.phoneNumberId, msg.id).catch(() => {});

  const text = msg.text?.trim() || '';
  const hasMedia = Boolean(msg.media && isOrderMedia(msg.media.mimeType));

  if (!hasMedia && !text) {
    await reply(token, msg, 'Aster Medicines: please send your order as a text message or a clear photo/PDF of the order list.');
    return;
  }
  // Short greetings are not orders.
  if (!hasMedia && /^(hi|hii+|hello|hey|namaste|ok|okay|thanks?|thank you|👍)[\s!.]*$/i.test(text)) {
    await reply(token, msg, 'Namaste from Aster Medicines. Send your order list (text or photo) here and we will confirm it.');
    return;
  }

  let image: { base64: string; mimeType: string } | undefined;
  let note = '';
  if (hasMedia) {
    try {
      image = await downloadMedia(token, msg.media!.id);
    } catch (error) {
      console.error('WhatsApp media download failed:', error);
      note = 'Photo could not be downloaded - check the original on WhatsApp';
      if (!text) {
        await reply(token, msg, 'Aster Medicines: we could not open your photo. Please send it again or type the order.');
        return;
      }
    }
  }

  const order = await createOrderFromMessage({
    source: 'whatsapp',
    mobileNumber: msg.from,
    partyName: msg.name ? `${msg.name} (WhatsApp)` : undefined,
    whatsappMessageId: msg.id,
    text: text || undefined,
    image,
    notes: note || undefined,
  });

  const lines = order.items.length;
  await reply(
    token,
    msg,
    lines > 0
      ? `Aster Medicines: order received ✅\nOrder no: ${order.orderNumber}\nItems read: ${lines}\nOur team will check and confirm it shortly.`
      : `Aster Medicines: we received your message (ref ${order.orderNumber}). Our team will read it and confirm the order shortly.`
  );
}
