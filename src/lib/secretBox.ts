import crypto from 'crypto';

/**
 * Encrypts secrets kept in the database (AES-256-GCM).
 * Key: WHATSAPP_TOKEN_KEY, falling back to NEXTAUTH_SECRET. Changing the key
 * makes stored tokens unreadable, so the number then has to be connected again.
 */
function key(): Buffer {
  const secret = process.env.WHATSAPP_TOKEN_KEY || process.env.NEXTAUTH_SECRET;
  if (!secret || secret.length < 16) throw new Error('WHATSAPP_TOKEN_KEY or NEXTAUTH_SECRET must be set (16+ chars)');
  return crypto.createHash('sha256').update(`whatsapp-token:${secret}`).digest();
}

export function sealSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), data.toString('base64')].join('.');
}

export function openSecret(sealed: string): string {
  const [v, iv, tag, data] = sealed.split('.');
  if (v !== 'v1' || !iv || !tag || !data) throw new Error('Bad sealed secret');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}
