import WhatsAppConnection from '@/models/WhatsAppConnection';
import { openSecret } from '@/lib/secretBox';

/**
 * Token for a number. A permanent system-user token in WHATSAPP_ACCESS_TOKEN wins,
 * because the signup token from Embedded Signup expires after 60 days.
 * Without it, the token stored when the number was connected is used.
 */
export async function tokenForPhoneNumber(phoneNumberId: string): Promise<string> {
  if (process.env.WHATSAPP_ACCESS_TOKEN) return process.env.WHATSAPP_ACCESS_TOKEN;
  const conn = await WhatsAppConnection.findOne({ phoneNumberId, active: true }, { encryptedToken: 1 }).lean<{
    encryptedToken: string;
  }>();
  if (!conn) return '';
  try {
    return openSecret(conn.encryptedToken);
  } catch (error) {
    console.error('Stored WhatsApp token could not be read (key changed?):', error);
    return '';
  }
}
