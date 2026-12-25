import { NextResponse } from 'next/server';
import { z } from 'zod';
import connectDB from '@/lib/db';
import { requireAdmin } from '@/lib/adminAuth';
import { sealSecret } from '@/lib/secretBox';
import { exchangeSignupCode, getPhoneNumberInfo, isWhatsAppConfigured, metaAppId, subscribeAppToWaba } from '@/lib/whatsapp';
import WhatsAppConnection from '@/models/WhatsAppConnection';
import AuditLog from '@/models/AuditLog';

export const runtime = 'nodejs';

/** Connection status for the admin page. Never returns the token. */
export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  await connectDB();
  const conns = await WhatsAppConnection.find({ active: true }, { encryptedToken: 0 }).sort({ updatedAt: -1 }).lean();
  return NextResponse.json({
    connections: conns.map((c) => ({
      id: String(c._id),
      wabaId: c.wabaId,
      phoneNumberId: c.phoneNumberId,
      displayPhoneNumber: c.displayPhoneNumber,
      verifiedName: c.verifiedName,
      coexistence: c.coexistence,
      connectedBy: c.connectedBy,
      updatedAt: c.updatedAt,
    })),
    ready: {
      appId: Boolean(metaAppId()),
      configId: Boolean(process.env.NEXT_PUBLIC_WHATSAPP_CONFIG_ID),
      webhook: isWhatsAppConfigured(),
    },
  });
}

const connectSchema = z.object({
  code: z.string().min(10).max(2000),
  wabaId: z.string().regex(/^\d{5,25}$/),
  phoneNumberId: z.string().regex(/^\d{5,25}$/),
});

/** Finishes Embedded Signup: code -> token, subscribe our app, save the number. */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const parsed = connectSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Signup details missing. Please try again.' }, { status: 400 });
  const { code, wabaId, phoneNumberId } = parsed.data;

  try {
    const token = await exchangeSignupCode(code);
    await subscribeAppToWaba(token, wabaId);
    const info = await getPhoneNumberInfo(token, phoneNumberId).catch(() => ({}) as Record<string, string | undefined>);

    await connectDB();
    const who = auth.session.user?.email || undefined;
    await WhatsAppConnection.updateMany({ phoneNumberId: { $ne: phoneNumberId } }, { active: false });
    const conn = await WhatsAppConnection.findOneAndUpdate(
      { phoneNumberId },
      {
        wabaId,
        phoneNumberId,
        displayPhoneNumber: info.display_phone_number,
        verifiedName: info.verified_name,
        encryptedToken: sealSecret(token),
        coexistence: true,
        active: true,
        connectedBy: who,
      },
      { upsert: true, new: true }
    );
    await AuditLog.create({
      action: 'whatsapp.connect',
      summary: `Connected WhatsApp number ${info.display_phone_number || phoneNumberId}`,
      entity: 'whatsapp',
      entityId: phoneNumberId,
      diff: { wabaId, phoneNumberId, displayPhoneNumber: info.display_phone_number },
      performedBy: who || 'admin',
    }).catch((e: unknown) => console.error('Audit log failed:', e));

    return NextResponse.json({ ok: true, displayPhoneNumber: conn.displayPhoneNumber, verifiedName: conn.verifiedName });
  } catch (error) {
    console.error('WhatsApp connect failed:', error);
    return NextResponse.json({ message: (error as Error).message.slice(0, 300) }, { status: 502 });
  }
}
