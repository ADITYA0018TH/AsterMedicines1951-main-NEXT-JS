import crypto from 'crypto';

/** WhatsApp Cloud API (Meta) helpers for the order webhook. */

const GRAPH = () => `https://graph.facebook.com/${process.env.WHATSAPP_GRAPH_VERSION || 'v21.0'}`;
const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
const ORDER_MEDIA = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_VERIFY_TOKEN && process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_ACCESS_TOKEN);
}

/** Checks Meta's X-Hub-Signature-256 header against the raw request body. */
export function verifySignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header || !header.startsWith('sha256=') || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  const given = header.slice('sha256='.length);
  if (given.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given, 'hex'), Buffer.from(expected, 'hex'));
}

export interface IncomingMessage {
  id: string;
  from: string;
  name?: string;
  phoneNumberId: string;
  type: string;
  text?: string;
  media?: { id: string; mimeType: string };
}

/** Pulls the customer messages out of a webhook payload (status updates are ignored). */
export function parseWebhook(payload: unknown): IncomingMessage[] {
  const out: IncomingMessage[] = [];
  const entries = (payload as { entry?: unknown[] })?.entry;
  if (!Array.isArray(entries)) return out;

  for (const entry of entries as Array<{ changes?: Array<{ field?: string; value?: Record<string, unknown> }> }>) {
    for (const change of entry.changes ?? []) {
      if (change.field !== 'messages' || !change.value) continue;
      const value = change.value as {
        metadata?: { phone_number_id?: string };
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        messages?: Array<Record<string, unknown>>;
      };
      const phoneNumberId = value.metadata?.phone_number_id;
      if (!phoneNumberId) continue;
      for (const m of value.messages ?? []) {
        const id = String(m.id ?? '');
        const from = String(m.from ?? '');
        if (!id || !from) continue;
        const type = String(m.type ?? 'unknown');
        const contact = value.contacts?.find((c) => c.wa_id === from) ?? value.contacts?.[0];
        const msg: IncomingMessage = { id, from, name: contact?.profile?.name, phoneNumberId, type };
        if (type === 'text') {
          msg.text = String((m.text as { body?: string })?.body ?? '');
        } else if (type === 'image' || type === 'document') {
          const media = m[type] as { id?: string; mime_type?: string; caption?: string } | undefined;
          if (media?.id) msg.media = { id: media.id, mimeType: (media.mime_type || '').split(';')[0].trim() };
          if (media?.caption) msg.text = media.caption;
        }
        out.push(msg);
      }
    }
  }
  return out;
}

export function isOrderMedia(mimeType: string): boolean {
  return ORDER_MEDIA.has(mimeType);
}

async function graph(path: string, init?: RequestInit) {
  const res = await fetch(path.startsWith('http') ? path : `${GRAPH()}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`, ...(init?.headers || {}) },
  });
  if (!res.ok) throw new Error(`WhatsApp API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

/** Downloads a photo or PDF that a party sent. */
export async function downloadMedia(mediaId: string): Promise<{ base64: string; mimeType: string }> {
  const info = (await (await graph(encodeURIComponent(mediaId))).json()) as { url?: string; mime_type?: string; file_size?: number };
  if (!info.url) throw new Error('WhatsApp media has no URL');
  if (info.file_size && info.file_size > MAX_MEDIA_BYTES) throw new Error('WhatsApp media too large');
  // The media URL must only ever be Meta's CDN; the bearer token goes with it.
  const host = new URL(info.url).hostname;
  if (!host.endsWith('.fbsbx.com') && !host.endsWith('.facebook.com') && !host.endsWith('.whatsapp.net')) {
    throw new Error(`Unexpected media host ${host}`);
  }
  const bytes = Buffer.from(await (await graph(info.url)).arrayBuffer());
  if (bytes.length > MAX_MEDIA_BYTES) throw new Error('WhatsApp media too large');
  return { base64: bytes.toString('base64'), mimeType: (info.mime_type || 'image/jpeg').split(';')[0].trim() };
}

/** Sends a plain text reply. Free inside the 24h window after the party's message. */
export async function sendText(phoneNumberId: string, to: string, body: string): Promise<void> {
  await graph(`${encodeURIComponent(phoneNumberId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: body.slice(0, 4000) } }),
  });
}

export async function markRead(phoneNumberId: string, messageId: string): Promise<void> {
  await graph(`${encodeURIComponent(phoneNumberId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', status: 'read', message_id: messageId }),
  });
}
