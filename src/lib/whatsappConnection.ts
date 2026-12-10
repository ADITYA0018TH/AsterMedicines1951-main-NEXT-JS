import WhatsAppConnection from '@/models/WhatsAppConnection';
import { openSecret } from '@/lib/secretBox';

/** Token for a number: the one stored when it was connected, else WHATSAPP_ACCESS_TOKEN (test number). */
export async function tokenForPhoneNumber(phoneNumberId: string): Promise<string> {
  const conn = await WhatsAppConnection.findOne({ phoneNumberId, active: true }, { encryptedToken: 1 }).lean<{
    encryptedToken: string;
  }>();
  if (conn) {
    try {
      return openSecret(conn.encryptedToken);
    } catch (error) {
      console.error('Stored WhatsApp token could not be read (key changed?):', error);
    }
  }
  return process.env.WHATSAPP_ACCESS_TOKEN || '';
}
