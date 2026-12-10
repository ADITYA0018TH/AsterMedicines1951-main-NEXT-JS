import { NextResponse } from 'next/server';
import { cataloguePattern, catalogueTerms } from '@/lib/asterCatalogueSearch';
import connectDB from '@/lib/db';
import { getProductPath } from '@/lib/productSlug';
import { getClientIp, rateLimit } from '@/lib/rateLimit';
import Product from '@/models/Product';

const headers = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  if (process.env.ASTER_PUBLIC_CATALOGUE_ENABLED !== 'true') {
    return new NextResponse(null, { status: 404, headers });
  }

  const quota = rateLimit('aster-catalogue:' + getClientIp(request), { limit: 30, windowSec: 60 });
  if (!quota.success) {
    return NextResponse.json({ message: 'Too many searches. Please try again shortly.' }, {
      status: 429,
      headers: { ...headers, 'Retry-After': String(Math.max(1, Math.ceil((quota.resetAt - Date.now()) / 1000))) },
    });
  }

  const body = await request.json().catch(() => null);
  if (typeof body?.question !== 'string' || body.question.length > 500 || !body.question.trim()) {
    return NextResponse.json({ message: 'Invalid search' }, { status: 400, headers });
  }
  const terms = catalogueTerms(body.question);
  if (!terms.length) {
    return NextResponse.json({ products: [], message: 'Enter a product or composition name.' }, { headers });
  }

  try {
    await connectDB();
    const filters = terms.map(term => {
      const pattern = cataloguePattern(term);
      return { $or: [{ name: pattern }, { composition: pattern }, { strengthVariants: pattern }] };
    });
    const matches = await Product.find({ $and: filters })
      .select('name slug composition strengthVariants packagingOptions storageConditions shelfLife')
      .sort({ name: 1, _id: 1 })
      .limit(8)
      .maxTimeMS(3000);

    const products = matches.map(product => ({
      name: product.name,
      path: getProductPath(product),
      composition: product.composition,
      strengthVariants: product.strengthVariants,
      packagingOptions: product.packagingOptions,
      storageConditions: product.storageConditions,
      shelfLife: product.shelfLife,
    }));
    const message = products.length
      ? 'Catalogue information only. Confirm specifications with Aster Medicines.'
      : 'No matching products. Try the brand or composition name.';
    return NextResponse.json({ products, message }, { headers });
  } catch {
    return NextResponse.json({ message: 'Catalogue unavailable' }, { status: 503, headers });
  }
}
