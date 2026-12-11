import { packHeading, procurementSummary, productHeading } from "@/lib/manufacturing";
import { cache } from "react";
import { pageMetadata } from "@/lib/pageMetadata";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ProductDetailContent from "@/components/ProductDetailContent";
import { getProduct, getRelatedProducts, getAllProducts, getLinkedSizes } from "@/lib/products";
import ProductJsonLd from "@/components/ProductJsonLd";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import {
  getPackPages,
  getPackPath,
  getProductPath,
  getProductSlug,
  normalizeProductRouteSegment,
} from "@/lib/productSlug";

// Each packing of a product has its own page: /products/<product>/<pack size>.
export const revalidate = 3600;
const loadProduct = cache(getProduct);

export async function generateStaticParams() {
  const products = await getAllProducts();
  return products.flatMap(product =>
    getPackPages((product.packLabels || []).map(label => ({ label }))).map(({ slug }) => ({
      id: getProductSlug(product),
      pack: slug,
    }))
  );
}

type Props = {
  params: Promise<{ id: string; pack: string }>;
};

async function loadPack(id: string, packSegment: string) {
  const product = await loadProduct(id);
  if (!product) return null;
  const slug = normalizeProductRouteSegment(packSegment).toLowerCase();
  const page = getPackPages(product.packVariants).find(entry => entry.slug === slug);
  return page ? { product, pack: page.pack, slug: page.slug } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, pack: packSegment } = await params;
  const found = await loadPack(id, packSegment);
  if (!found) notFound();
  const { product, pack } = found;

  const summary = (procurementSummary(product) || product.description || product.detailedDescription || product.name).replace(/\s+/g, " ").trim();
  const prefixed = `${pack.label}: ${summary}`;
  const description = prefixed.length <= 170 ? prefixed : prefixed.slice(0, 167).replace(/\s+\S*$/, "") + "…";
  const image = pack.images?.[0] || product.images[0];
  return pageMetadata(packHeading(product, pack), description, getPackPath(product, pack), image);
}

export default async function ProductPackPage({ params }: Props) {
  const { id, pack: packSegment } = await params;
  const found = await loadPack(id, packSegment);
  if (!found) return notFound();
  const { product, pack, slug } = found;

  const canonicalPath = getPackPath(product, pack);
  if (normalizeProductRouteSegment(id) !== getProductSlug(product) || normalizeProductRouteSegment(packSegment) !== slug) {
    permanentRedirect(canonicalPath);
  }

  const [relatedProducts, linkedSizes] = await Promise.all([
    getRelatedProducts(product.category, product.id),
    getLinkedSizes(product),
  ]);

  return (
    <>
      <ProductJsonLd product={product} pack={pack} />
      <BreadcrumbJsonLd
        items={[
          { name: "Home", item: "/" },
          { name: "Products", item: "/products" },
          { name: product.category, item: `/products?category=${encodeURIComponent(product.category)}` },
          { name: productHeading(product), item: getProductPath(product) },
          { name: pack.label, item: canonicalPath },
        ]}
      />
      <ProductDetailContent product={product} relatedProducts={relatedProducts} otherPacks={[]} activePackSlug={slug} linkedSizes={linkedSizes} />
    </>
  );
}
