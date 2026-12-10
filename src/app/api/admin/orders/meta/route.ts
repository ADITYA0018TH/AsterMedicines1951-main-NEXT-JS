import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import { canApproveRates, mdEmails, requireAdmin } from '@/lib/adminAuth';
import Party from '@/models/Party';
import { loadMatchableProducts } from '@/lib/orderProcessing';
import { aiProviderName, isAIEnabled } from '@/lib/orderAI';

export const runtime = 'nodejs';

/** Lookups the orders screen needs: product list, active parties, AI status. */
export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    await connectDB();
    const [products, parties] = await Promise.all([
      loadMatchableProducts(),
      Party.find({ active: true }, { name: 1, mobileNumber: 1, city: 1, approvedRates: 1 }).sort({ name: 1 }).lean(),
    ]);

    return NextResponse.json({
      products: products.sort((a, b) => a.name.localeCompare(b.name)),
      parties: parties.map((p) => ({
        _id: String(p._id),
        name: p.name,
        mobileNumber: p.mobileNumber,
        city: p.city,
        approvedRates: p.approvedRates,
      })),
      aiEnabled: isAIEnabled(),
      aiProvider: aiProviderName(),
      autoApprove: process.env.ORDER_AUTO_APPROVE === 'true',
      canApproveRates: canApproveRates(auth.session),
      mdApprovalOn: mdEmails().length > 0,
    });
  } catch (error) {
    console.error('Error fetching order meta:', error);
    return NextResponse.json({ message: 'Error fetching order data' }, { status: 500 });
  }
}
