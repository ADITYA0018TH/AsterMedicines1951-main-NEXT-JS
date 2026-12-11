import JsonLd from "@/components/JsonLd";
import { getCatalogueProducts, withPackCards } from "@/lib/products";
import { pageMetadata } from "@/lib/pageMetadata";
import type { Metadata } from "next";
import ProductsContent from "@/components/ProductsContent";
import { generateProductCatalogData } from "@/data/structuredData";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";

export const metadata: Metadata = pageMetadata(
    "Injection, Syrup and Baby Care Catalogue",
    "Browse Aster Medicines formulations by name or category. View product specifications, compare presentations and enquire about bulk supply.",
    "/products"
);

export default async function ProductsPage({ searchParams }: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const [products, filters] = await Promise.all([getCatalogueProducts().then(withPackCards), searchParams]);
  return (
    <>
      {!filters.q && !filters.category && <JsonLd data={generateProductCatalogData(products)} />}
      <BreadcrumbJsonLd items={[{ name: "Home", item: "/" }, { name: "Products", item: "/products" }]} />
      <ProductsContent products={products} />
    </>
  );
}
