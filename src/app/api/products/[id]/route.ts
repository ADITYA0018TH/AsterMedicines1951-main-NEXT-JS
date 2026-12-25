import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getProductPath } from '@/lib/productSlug';
import connectDB from '@/lib/db';
import { requireAdmin } from '@/lib/adminAuth';
import Product from '@/models/Product';
import { generateUniqueProductSlug, getProduct } from '@/lib/products';
import { logAudit } from '@/lib/audit';
import { getClientIp } from '@/lib/rateLimit';
import { z } from 'zod';
import { requiredProductText, optionalProductText } from '@/lib/productText';
import { cartonSchema, containerSchema, packVariantsSchema } from '@/lib/cartonSchema';
import {
  isValidObjectId,
  sanitizeAssetPath,
  sanitizeUrl,
  toSafeBoolean,
} from '@/lib/inputSecurity';

const productImageSchema = z.string().min(1).max(2048).transform((value) => {
  const safeUrl = sanitizeUrl(value, 2048);
  if (safeUrl) {
    return safeUrl;
  }

  const safeAssetPath = sanitizeAssetPath(value, 2048);
  return safeAssetPath;
}).refine((value) => Boolean(value), 'Invalid image URL');

const productUpdateSchema = z.object({
  carton: cartonSchema,
  container: containerSchema,
  packVariants: packVariantsSchema.optional(),
  name: requiredProductText(200).optional(),
  description: requiredProductText(5000).optional(),
  price: z.preprocess((value) => Number(value), z.number().finite().min(0).max(100000000)).optional(),
  category: requiredProductText(120).optional(),
  images: z.array(productImageSchema).min(1).max(20).optional(),
  stock: z.preprocess((value) => Number(value), z.number().int().min(0).max(1000000)).optional(),
  featured: z.any().optional().transform((value) => value === undefined ? undefined : toSafeBoolean(value)),
  composition: optionalProductText(2000),
  dosageInstructions: optionalProductText(2000),
  indications: optionalProductText(2000),
  sideEffects: optionalProductText(2000),
  precautions: optionalProductText(2000),
  isQualityAssured: z.any().optional().transform((value) => value === undefined ? undefined : toSafeBoolean(value)),
  isGmpCertified: z.any().optional().transform((value) => value === undefined ? undefined : toSafeBoolean(value)),
  isWhoApproved: z.any().optional().transform((value) => value === undefined ? undefined : toSafeBoolean(value)),
  strengthVariants: z.array(z.string().max(100)).max(20).optional(),
  packagingOptions: z.array(z.string().max(200)).max(20).optional(),
  storageConditions: optionalProductText(500),
  shelfLife: optionalProductText(100),
}).strict().refine((value) => Object.keys(value).length > 0, 'At least one field is required for update');

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const product = await getProduct(id);

    if (!product) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error('Error fetching product:', error);
    return NextResponse.json({ message: 'Error fetching product' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    await connectDB();
    const { id } = await params;

    if (!isValidObjectId(id)) {
      return NextResponse.json({ message: 'Invalid product id' }, { status: 400 });
    }

    const body = await request.json();
    const parsedUpdates = productUpdateSchema.safeParse(body);

    if (!parsedUpdates.success) {
      return NextResponse.json(
        { message: 'Validation Error', errors: parsedUpdates.error.format() },
        { status: 400 }
      );
    }

    const updatePayload: Record<string, unknown> = { ...parsedUpdates.data };
    if (typeof parsedUpdates.data.name === 'string' && parsedUpdates.data.name) {
      const existing = await Product.findById(id, 'name slug');
      updatePayload.slug = existing?.name === parsedUpdates.data.name && existing.slug
        ? existing.slug
        : await generateUniqueProductSlug(parsedUpdates.data.name, id);
    }

    const unset: Record<string, 1> = {};
    // Fields the request left out stay as they are.
    for (const [field, value] of Object.entries(updatePayload)) {
      if (value === undefined && !Object.hasOwn(body, field)) delete updatePayload[field];
    }
    for (const field of ["storageConditions", "shelfLife"]) {
      if (Object.hasOwn(body, field) && updatePayload[field] === undefined) {
        delete updatePayload[field];
        unset[field] = 1;
      }
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      id,
      { $set: updatePayload, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
      { new: true, runValidators: true }
    );

    if (!updatedProduct) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }

    revalidatePath(getProductPath({ name: updatedProduct.name, slug: updatedProduct.slug }));
    // The catalogue and homepage are cached pages built from the product list.
    revalidatePath('/products');
    revalidatePath('/');

    await logAudit({
      action: 'product.update',
      summary: `Updated product "${updatedProduct.name}"`,
      entity: 'Product',
      entityId: id,
      diff: parsedUpdates.data as Record<string, unknown>,
      performedBy: 'admin',
      ip: getClientIp(request),
    });

    return NextResponse.json({ message: 'Product updated successfully', product: updatedProduct });
  } catch (error) {
    console.error('Error updating product:', error);
    return NextResponse.json({ message: 'Error updating product' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    await connectDB();
    const { id } = await params;

    if (!isValidObjectId(id)) {
      return NextResponse.json({ message: 'Invalid product id' }, { status: 400 });
    }

    const deletedProduct = await Product.findByIdAndDelete(id);

    if (!deletedProduct) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }

    await logAudit({
      action: 'product.delete',
      summary: `Deleted product "${deletedProduct.name}"`,
      entity: 'Product',
      entityId: id,
      performedBy: 'admin',
      ip: getClientIp(request),
    });

    revalidatePath('/products');
    revalidatePath('/');
    return NextResponse.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Error deleting product:', error);
    return NextResponse.json({ message: 'Error deleting product' }, { status: 500 });
  }
}
