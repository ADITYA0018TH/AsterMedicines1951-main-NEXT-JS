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

// Cached and served as static HTML (refreshed hourly, and whenever a product is saved).
// The search box and category filter read the URL in the browser, so the server never
// needs the query string: reading it here made every visit wait for the database.
export const revalidate = 3600;

export default async function ProductsPage() {
  const products = await getCatalogueProducts().then(withPackCards);
  return (
    <>
      <JsonLd data={generateProductCatalogData(products)} />
      <BreadcrumbJsonLd items={[{ name: "Home", item: "/" }, { name: "Products", item: "/products" }]} />
      <ProductsContent products={products} />
    </>
  );
}
