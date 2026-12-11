import { oilPackSize, procurementSummary, productHeading } from "@/lib/manufacturing";
import { cache } from "react";
import { pageMetadata } from "@/lib/pageMetadata";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ProductDetailContent from "@/components/ProductDetailContent";
import { getProduct, getRelatedProducts, getAllProducts, getLinkedSizes } from "@/lib/products";
import ProductJsonLd from "@/components/ProductJsonLd";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import { getProductPath, getProductSlug, normalizeProductRouteSegment } from "@/lib/productSlug";

// Revalidate product pages every 1 hour (ISR)
export const revalidate = 3600;
const loadProduct = cache(getProduct);

// Pre-render known product pages at build time
export async function generateStaticParams() {
  const products = await getAllProducts();
  return products.map((p) => ({ id: getProductSlug(p) }));
}

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const product = await loadProduct(id);
  if (!product) notFound();

  const summary = (procurementSummary(product) || product.description || product.detailedDescription || product.name).replace(/\s+/g, " ").trim();
  const description = summary.length <= 170 ? summary : summary.slice(0, 167).replace(/\s+\S*$/, "") + "…";
  return pageMetadata(productHeading(product), description, getProductPath(product), product.images[0]);
}

export default async function ProductDetailPage({ params }: Props) {
  const { id } = await params;
  const product = await loadProduct(id);

  if (!product) {
    return notFound();
  }

  const routeSegment = normalizeProductRouteSegment(id);
  const canonicalSegment = getProductSlug(product);
  if (routeSegment !== canonicalSegment) {
    permanentRedirect(getProductPath(product));
  }

  // Fetch related products for the section
  const [relatedProducts, catalogue, linkedSizes] = await Promise.all([
    getRelatedProducts(product.category, product.id),
    oilPackSize(product.name) ? getAllProducts() : Promise.resolve([]),
    getLinkedSizes(product),
  ]);
  const packs = new Map<number, string>();
  for (const item of catalogue) {
    const size = oilPackSize(item.name);
    if (size && size !== oilPackSize(product.name) && !packs.has(size)) packs.set(size, getProductPath(item));
  }
  const otherPacks = Array.from(packs, ([size, href]) => ({ size, href })).sort((a, b) => a.size - b.size);

  return (
    <>
      <ProductJsonLd product={product} />
      <BreadcrumbJsonLd
        items={[
          { name: "Home", item: "/" },
          { name: "Products", item: "/products" },
          { name: product.category, item: `/products?category=${encodeURIComponent(product.category)}` },
          { name: product.name, item: getProductPath(product) },
        ]}
      />
      <ProductDetailContent product={product} relatedProducts={relatedProducts} otherPacks={otherPacks} linkedSizes={linkedSizes} />
    </>
  );
}