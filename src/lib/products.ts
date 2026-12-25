import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import ProductModel from '@/models/Product';
import { Product } from '@/types/product';
import { products as staticProducts } from '@/data/products';
import type { Product as StaticProduct } from '@/data/products';
import { escapeHtml, isValidObjectId } from '@/lib/inputSecurity';
import { decodeProductText } from '@/lib/productText';
import { packHeading } from '@/lib/manufacturing';
import { rankRelatedProducts, relatedReason } from '@/lib/relatedProducts';
import {
  extractIdentifierFromProductSegment,
  getLegacyProductSlug,
  getPackPages,
  getPackPath,
  getProductPath,
  getProductSlug,
  normalizeProductRouteSegment,
  sizeFromName,
  slugifyProductName,
} from '@/lib/productSlug';

type ProductRecord = {
  carton?: Product['carton'];
  container?: Product['container'];
  packVariants?: Product['packVariants'];
  sizeGroup?: string;
  packLabel?: string;
  _id: { toString(): string };
  slug?: string;
  name: string;
  description: string;
  category: string;
  stock?: number;
  strengthVariants?: string[];
  packagingOptions?: string[];
  storageConditions?: string;
  shelfLife?: string;
  featured?: boolean;
  images: string[];
  price: number;
  composition?: string;
  indications?: string;
  dosageInstructions?: string;
  sideEffects?: string;
  precautions?: string;
  isQualityAssured?: boolean;
  isGmpCertified?: boolean;
  isWhoApproved?: boolean;
  updatedAt?: Date | string;
};

const staticSlugs = new Set(
  staticProducts.map((product) => getProductSlug({ name: product.name, slug: product.slug }))
);

function toProductRecord(product: unknown): ProductRecord {
  return product instanceof mongoose.Document ? product.toObject<ProductRecord>() : product as ProductRecord;
}

function buildProduct(product: ProductRecord, slug: string): Product {
  const stock = product.stock || 0;
  const featured = product.featured || false;

  return {
    id: product._id.toString(),
    carton: product.carton,
    container: product.container,
    packVariants: Array.isArray(product.packVariants)
      ? product.packVariants.map(variant => ({
          ...(variant.name ? { name: variant.name } : {}),
          label: variant.label,
          ...(variant.price !== undefined ? { price: variant.price } : {}),
          ...(variant.stock !== undefined ? { stock: variant.stock } : {}),
          images: Array.isArray(variant.images) ? variant.images : [],
          ...(variant.carton !== undefined ? { carton: variant.carton } : {}),
          ...(variant.container !== undefined ? { container: variant.container } : {}),
        }))
      : [],
    ...(product.sizeGroup ? { sizeGroup: product.sizeGroup } : {}),
    ...(product.packLabel ? { packLabel: product.packLabel } : {}),
    slug,
    name: product.name,
    description: product.description,
    category: product.category,
    dosage: product.strengthVariants?.join(', ') || '',
    strengthVariants: product.strengthVariants,
    packagingOptions: product.packagingOptions,
    storageConditions: product.storageConditions,
    shelfLife: product.shelfLife,
    features: [
      `Price: ₹${product.price}`,
      `Category: ${product.category}`,
      ...(featured ? ['Featured Product'] : []),
      ...(product.isQualityAssured ? ['Quality Assured'] : []),
      ...(product.isGmpCertified ? ['GMP Certified'] : []),
      ...(product.isWhoApproved ? ['WHO Approved'] : []),
    ],
    images: product.images,
    price: product.price,
    availability: stock > 0 ? 'In Stock' : 'Out of Stock',
    detailedDescription: product.description,
    composition: product.composition || 'Available on request - Please contact for detailed composition information',
    indications: product.indications || 'Please consult healthcare professional for indications and usage',
    dosageInstructions: product.dosageInstructions || 'As prescribed by physician',
    sideEffects: product.sideEffects || 'Consult your healthcare provider for potential side effects',
    precautions: product.precautions || 'Keep out of reach of children. Store in a cool, dry place. Consult physician before use.',
    isQualityAssured: product.isQualityAssured,
    isGmpCertified: product.isGmpCertified,
    isWhoApproved: product.isWhoApproved,
    stock,
    featured,
  };
}

function transformProduct(product: ProductRecord): Product {
  return buildProduct(product, getProductSlug({ name: product.name, slug: product.slug }));
}

function transformStaticProduct(product: StaticProduct): Product {
  const slug = getProductSlug({ name: product.name, slug: product.slug });

  return {
    ...product,
    id: product.id.toString(),
    slug,
    stock: 0,
    featured: false,
    price: product.price || 0,
    availability: product.availability || 'Contact',
  };
}

function findStaticProduct(routeSegment: string): Product | null {
  const exactIdMatch = staticProducts.find((product) => product.id.toString() === routeSegment);
  if (exactIdMatch) {
    return transformStaticProduct(exactIdMatch);
  }

  const slugMatch = staticProducts.find((product) => {
    const canonicalSlug = getProductSlug({ name: product.name, slug: product.slug });
    const legacySlug = getLegacyProductSlug(product.name, product.id);

    return routeSegment === canonicalSlug || routeSegment === legacySlug;
  });
  if (slugMatch) {
    return transformStaticProduct(slugMatch);
  }

  // Only use extracted numeric IDs when they match the legacy slug format (name-id).
  // Do NOT blindly extract trailing numbers from arbitrary slugs, as slugs like
  // "dextrose-injection-i-p-50-2" would falsely extract "2" and match product id=2.
  const extractedId = extractIdentifierFromProductSegment(routeSegment);
  if (extractedId && /^\d+$/.test(extractedId)) {
    const idMatch = staticProducts.find((product) => {
      const legacySlug = getLegacyProductSlug(product.name, product.id);
      return product.id.toString() === extractedId && routeSegment === legacySlug;
    });
    if (idMatch) {
      return transformStaticProduct(idMatch);
    }
  }

  return null;
}


export async function generateUniqueProductSlug(
  name: string,
  excludeProductId?: string,
  reservedSlugs: Set<string> = new Set(),
): Promise<string> {
  const baseSlug = slugifyProductName(name);
  const queryBase: Record<string, unknown> = {};
  if (excludeProductId && isValidObjectId(excludeProductId)) {
    queryBase._id = { $ne: new mongoose.Types.ObjectId(excludeProductId) };
  }

  for (let suffix = 1; suffix <= 10000; suffix += 1) {
    const candidate = suffix === 1 ? baseSlug : `${baseSlug}-${suffix}`;
    if (staticSlugs.has(candidate) || reservedSlugs.has(candidate)) {
      continue;
    }

    const existing = await ProductModel.findOne({ ...queryBase, slug: candidate }, '_id').lean();
    if (!existing) {
      return candidate;
    }
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = `${baseSlug}-${Date.now()}-${attempt + 1}`;
    if (staticSlugs.has(candidate) || reservedSlugs.has(candidate)) {
      continue;
    }

    const existing = await ProductModel.findOne({ ...queryBase, slug: candidate }, '_id').lean();
    if (!existing) {
      return candidate;
    }
  }

  throw new Error('Unable to generate a unique product slug');
}

export type ProductSlugBackfillResult = {
  dryRun: boolean;
  scanned: number;
  updated: number;
  unchanged: number;
  failed: number;
  updates: Array<{
    id: string;
    name: string;
    previousSlug: string | null;
    nextSlug: string;
  }>;
  failures: Array<{
    id: string;
    name: string;
    reason: string;
  }>;
};

export async function backfillProductSlugs(options?: {
  dryRun?: boolean;
  limit?: number;
}): Promise<ProductSlugBackfillResult> {
  const dryRun = options?.dryRun === true;
  const limit = options?.limit && options.limit > 0 ? Math.floor(options.limit) : 0;

  await connectDB();

  const query = ProductModel.find({}, '_id name slug').sort({ _id: 1 });
  if (limit > 0) {
    query.limit(limit);
  }

  const products = await query;
  const reservedSlugs = new Set(staticSlugs);

  const result: ProductSlugBackfillResult = {
    dryRun,
    scanned: products.length,
    updated: 0,
    unchanged: 0,
    failed: 0,
    updates: [],
    failures: [],
  };

  for (const product of products) {
    const record = toProductRecord(product);
    const id = record._id.toString();
    const previousSlug = typeof record.slug === 'string' && record.slug ? record.slug : null;

    try {
      const canonicalSlug = getProductSlug({ name: record.name, slug: record.slug });
      const currentSlug = previousSlug ? previousSlug.trim().toLowerCase() : '';

      const isNormalized = Boolean(currentSlug) && currentSlug === canonicalSlug;
      const isCollision = reservedSlugs.has(canonicalSlug);

      if (isNormalized && !isCollision) {
        reservedSlugs.add(canonicalSlug);
        result.unchanged += 1;
        continue;
      }

      const nextSlug = await generateUniqueProductSlug(record.name, id, reservedSlugs);
      reservedSlugs.add(nextSlug);

      if (!dryRun) {
        await ProductModel.updateOne({ _id: record._id }, { $set: { slug: nextSlug } });
      }

      result.updated += 1;
      result.updates.push({
        id,
        name: record.name,
        previousSlug,
        nextSlug,
      });
    } catch (error) {
      result.failed += 1;
      result.failures.push({
        id,
        name: record.name,
        reason: error instanceof Error ? error.message : 'Unknown error during slug backfill',
      });
    }
  }

  return result;
}

async function ensureDbProductSlug(product: ProductRecord): Promise<string> {
  if (product.slug) {
    const normalized = getProductSlug({ name: product.name, slug: product.slug });
    if (normalized === product.slug) {
      return normalized;
    }

    try {
      await ProductModel.updateOne({ _id: product._id }, { $set: { slug: normalized } });
      return normalized;
    } catch {
      const fallback = await generateUniqueProductSlug(product.name, product._id.toString());
      await ProductModel.updateOne({ _id: product._id }, { $set: { slug: fallback } });
      return fallback;
    }
  }

  const generatedSlug = await generateUniqueProductSlug(product.name, product._id.toString());
  await ProductModel.updateOne(
    { _id: product._id, $or: [{ slug: { $exists: false } }, { slug: '' }, { slug: null }] },
    { $set: { slug: generatedSlug } },
  );

  return generatedSlug;
}

export async function getProduct(id: string): Promise<Product | null> {
  const routeSegment = normalizeProductRouteSegment(id).toLowerCase();
  if (!routeSegment) {
    return null;
  }

  const staticMatch = findStaticProduct(routeSegment);

  try {
    await connectDB();

    const slugProduct = await ProductModel.findOne({ slug: routeSegment });
    if (slugProduct) {
      return transformProduct(toProductRecord(slugProduct));
    }

    // The built-in catalogue is a fallback for when the database is down. Its old
    // URLs (e.g. /products/aster-ad-vitamin-baby-massage-oil-340ml) took the plain
    // slugs, so the database copies were saved with "-2". When the database has the
    // same product, serve that one: the page then redirects to its own URL.
    if (staticMatch) {
      const dbCopy = await ProductModel.findOne({ name: staticMatch.name });
      if (dbCopy) {
        const record = toProductRecord(dbCopy);
        return buildProduct(record, await ensureDbProductSlug(record));
      }
      return staticMatch;
    }

    const directObjectId = isValidObjectId(routeSegment) ? routeSegment : null;
    const extractedIdentifier = extractIdentifierFromProductSegment(routeSegment);
    const extractedObjectId = extractedIdentifier && isValidObjectId(extractedIdentifier)
      ? extractedIdentifier
      : null;

    const preferredObjectId = directObjectId || extractedObjectId;
    if (preferredObjectId) {
      const product = await ProductModel.findById(preferredObjectId);
      if (product) {
        const record = toProductRecord(product);
        const slug = await ensureDbProductSlug(record);
        return buildProduct(record, slug);
      }
    }

    const dbProducts = await ProductModel.find({});
    const slugMatchedProduct = dbProducts.find((product) => {
      const record = toProductRecord(product);
      const canonicalSlug = getProductSlug({ name: record.name, slug: record.slug });
      const fallbackNameSlug = slugifyProductName(record.name);
      const legacySlug = getLegacyProductSlug(record.name, record._id.toString());

      return (
        routeSegment === canonicalSlug
        || routeSegment === fallbackNameSlug
        || routeSegment === legacySlug
      );
    });

    if (!slugMatchedProduct) {
      return null;
    }

    const slugMatchedRecord = toProductRecord(slugMatchedProduct);
    const slug = await ensureDbProductSlug(slugMatchedRecord);
    return buildProduct(slugMatchedRecord, slug);
  } catch (error) {
    console.error('Error in getProduct:', error);
    if (staticMatch) return staticMatch;
    throw error;
  }
}

export async function getProductCategoryFilter(category: string) {
  const label = decodeProductText(category);
  if (escapeHtml(label) === label) return label;

  // distinct returns the stored values, including categories escaped by older saves.
  const stored = await ProductModel.distinct<string>('category');
  return { $in: [label, ...stored.filter(value => value !== label && decodeProductText(value) === label)] };
}

export type RelatedProduct = Product & {
  /** Why it is listed, e.g. "Also contains Ondansetron". */
  relatedBy: string;
};

/**
 * Up to `limit` other products that share a molecule with `product` (ranked
 * first) or its category. Its own linked sizes are left out, as the page lists them.
 */
export async function getRelatedProducts(product: Product, limit: number = 4): Promise<RelatedProduct[]> {
  const current = {
    id: product.id,
    name: product.name,
    category: product.category,
    composition: product.composition,
    sizeGroup: product.sizeGroup,
  };
  const staticCandidates = staticProducts.map(item => ({
    id: item.id.toString(),
    name: item.name,
    category: item.category,
    composition: item.composition,
    load: async () => transformStaticProduct(item),
  }));
  const pick = async (candidates: typeof staticCandidates) =>
    Promise.all(rankRelatedProducts(current, candidates, limit).map(async match => ({
      ...(await match.product.load()),
      relatedBy: relatedReason(match, product.category),
    })));

  try {
    await connectDB();
    const records = await ProductModel.find(
      {},
      '_id name slug description category composition sizeGroup images price stock strengthVariants isQualityAssured isGmpCertified isWhoApproved',
    ).sort({ createdAt: -1 });

    const dbCandidates = records.map(toProductRecord).map(record => ({
      id: record._id.toString(),
      name: record.name,
      category: record.category,
      composition: record.composition,
      sizeGroup: record.sizeGroup,
      load: async (): Promise<Product> => ({
        id: record._id.toString(),
        slug: await ensureDbProductSlug(record),
        name: record.name,
        description: record.description,
        category: record.category,
        dosage: record.strengthVariants?.join(', ') || '',
        features: [], // Minimal data for card
        images: record.images,
        price: record.price,
        availability: record.stock && record.stock > 0 ? 'In Stock' : 'Out of Stock',
        isQualityAssured: record.isQualityAssured,
        isGmpCertified: record.isGmpCertified,
        isWhoApproved: record.isWhoApproved,
      }),
    }));

    return await pick(dbCandidates.length ? dbCandidates : staticCandidates);
  } catch (error) {
    console.error('Error in getRelatedProducts:', error);
    return pick(staticCandidates);
  }
}

export async function getAllProducts(): Promise<{ id: string; name: string; slug: string; updatedAt?: Date; packLabels?: string[] }[]> {
  const staticIds = staticProducts.map(p => ({
    id: p.id.toString(),
    name: p.name,
    slug: getProductSlug({ name: p.name, slug: p.slug }),
  }));

  try {
    await connectDB();
    const products = await ProductModel.find({}, '_id name slug updatedAt packVariants.label');
    const dbIds = await Promise.all(
      products.map(async (product) => {
        const record = toProductRecord(product);
        const slug = await ensureDbProductSlug(record);

        return {
          id: record._id.toString(),
          name: record.name,
          slug,
          updatedAt: record.updatedAt ? new Date(record.updatedAt) : undefined,
          packLabels: (record.packVariants || []).map(pack => pack.label).filter(Boolean),
        };
      })
    );

    return dbIds.length ? dbIds : staticIds;
  } catch (error) {
    console.error('Error in getAllProducts:', error);
    return staticIds;
  }
}

export async function getCatalogueProducts(): Promise<Product[]> {
  try {
    await connectDB();
    const products = await ProductModel.find({}).sort({ createdAt: -1 });
    if (products.length) return products.map(product => transformProduct(toProductRecord(product)));
  } catch (error) {
    console.error('Error loading product catalogue:', error);
  }
  return staticProducts.map(transformStaticProduct);
}

export async function getAllProductsFull(): Promise<Product[]> {
  const staticFull = staticProducts.map(transformStaticProduct);

  try {
    await connectDB();
    const products = await ProductModel.find({});
    const dbFull = await Promise.all(
      products.map(async (product) => {
        const record = toProductRecord(product);
        const slug = await ensureDbProductSlug(record);
        return buildProduct(record, slug);
      })
    );

    return dbFull.length ? dbFull : staticFull;
  } catch (error) {
    console.error('Error in getAllProductsFull:', error);
    return staticFull;
  }
}

/** Separate products linked as other sizes of this product, this one included, smallest first. */
export async function getLinkedSizes(product: Product): Promise<{ id: string; label: string; href: string }[]> {
  if (!product.sizeGroup) return [];
  try {
    await connectDB();
    const members = await ProductModel.find({ sizeGroup: product.sizeGroup }, '_id name slug packLabel');
    if (members.length < 2) return [];
    return members
      .map(member => {
        const record = toProductRecord(member);
        return {
          id: record._id.toString(),
          label: record.packLabel?.trim() || sizeFromName(record.name) || record.name,
          href: getProductPath({ name: record.name, slug: record.slug }),
        };
      })
      .sort((a, b) => (parseFloat(a.label) || Infinity) - (parseFloat(b.label) || Infinity) || a.label.localeCompare(b.label));
  } catch (error) {
    console.error('Error loading linked sizes:', error);
    return [];
  }
}

/**
 * Catalogue cards: each product, followed by one card per packing that has its
 * own page, so every size can be found and opened from the catalogue.
 */
export function withPackCards(products: Product[]): Product[] {
  return products.flatMap(product => [
    product,
    ...getPackPages(product.packVariants).map(({ pack, slug }) => ({
      ...product,
      id: `${product.id}-${slug}`,
      path: getPackPath(product, pack),
      name: packHeading(product, pack),
      images: pack.images?.length ? pack.images : product.images,
      ...(pack.carton !== undefined ? { carton: pack.carton } : {}),
      ...(pack.container !== undefined ? { container: pack.container } : {}),
      ...(pack.price !== undefined ? { price: pack.price } : {}),
      ...(pack.stock !== undefined
        ? { stock: pack.stock, availability: pack.stock > 0 ? 'In Stock' : 'Out of Stock' }
        : {}),
      packVariants: [],
    })),
  ]);
}
