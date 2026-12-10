import crypto from 'crypto';

/** WhatsApp Cloud API (Meta) helpers for the order webhook. */

const GRAPH = () => `https://graph.facebook.com/${process.env.WHATSAPP_GRAPH_VERSION || 'v21.0'}`;
const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
const ORDER_MEDIA = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

/** Webhook can be verified. The send/download token comes from the connected number or WHATSAPP_ACCESS_TOKEN. */
export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_VERIFY_TOKEN && process.env.WHATSAPP_APP_SECRET);
}

export function metaAppId(): string {
  return process.env.NEXT_PUBLIC_META_APP_ID || '';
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

async function graph(token: string, path: string, init?: RequestInit) {
  if (!token) throw new Error('No WhatsApp access token');
  const res = await fetch(path.startsWith('http') ? path : `${GRAPH()}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers || {}) },
  });
  if (!res.ok) throw new Error(`WhatsApp API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

/** Downloads a photo or PDF that a party sent. */
export async function downloadMedia(token: string, mediaId: string): Promise<{ base64: string; mimeType: string }> {
  const info = (await (await graph(token, encodeURIComponent(mediaId))).json()) as { url?: string; mime_type?: string; file_size?: number };
  if (!info.url) throw new Error('WhatsApp media has no URL');
  if (info.file_size && info.file_size > MAX_MEDIA_BYTES) throw new Error('WhatsApp media too large');
  // The media URL must only ever be Meta's CDN; the bearer token goes with it.
  const host = new URL(info.url).hostname;
  if (!host.endsWith('.fbsbx.com') && !host.endsWith('.facebook.com') && !host.endsWith('.whatsapp.net')) {
    throw new Error(`Unexpected media host ${host}`);
  }
  const bytes = Buffer.from(await (await graph(token, info.url)).arrayBuffer());
  if (bytes.length > MAX_MEDIA_BYTES) throw new Error('WhatsApp media too large');
  return { base64: bytes.toString('base64'), mimeType: (info.mime_type || 'image/jpeg').split(';')[0].trim() };
}

/** Sends a plain text reply. Free inside the 24h window after the party's message. */
export async function sendText(token: string, phoneNumberId: string, to: string, body: string): Promise<void> {
  await graph(token, `${encodeURIComponent(phoneNumberId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: body.slice(0, 4000) } }),
  });
}

export async function markRead(token: string, phoneNumberId: string, messageId: string): Promise<void> {
  await graph(token, `${encodeURIComponent(phoneNumberId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', status: 'read', message_id: messageId }),
  });
}

// ---------- Embedded Signup (connect the business number) ----------

/** Swaps the code from the signup popup for a business integration token. */
export async function exchangeSignupCode(code: string): Promise<string> {
  const appId = metaAppId();
  const secret = process.env.WHATSAPP_APP_SECRET || '';
  if (!appId || !secret) throw new Error('NEXT_PUBLIC_META_APP_ID and WHATSAPP_APP_SECRET must be set');
  const url = new URL(`${GRAPH()}/oauth/access_token`);
  url.searchParams.set('client_id', appId);
  url.searchParams.set('client_secret', secret);
  url.searchParams.set('code', code);
  const res = await fetch(url);
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; error?: { message?: string } };
  if (!res.ok || !body.access_token) throw new Error(`Token exchange failed: ${body.error?.message || res.status}`);
  return body.access_token;
}

/** Makes Meta send this WhatsApp account's messages to our webhook. */
export async function subscribeAppToWaba(token: string, wabaId: string): Promise<void> {
  await graph(token, `${encodeURIComponent(wabaId)}/subscribed_apps`, { method: 'POST' });
}

export async function getPhoneNumberInfo(token: string, phoneNumberId: string) {
  const res = await graph(token, `${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name`);
  return (await res.json()) as { display_phone_number?: string; verified_name?: string };
}
