import type { Metadata } from "next";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import ProductIssuesContent from "@/components/ProductIssuesContent";
import { pageMetadata } from "@/lib/pageMetadata";
import { getCatalogueProducts } from "@/lib/products";

export const revalidate = 3600;

export const metadata: Metadata = pageMetadata(
  "Batch Verification & Product Quality Reporting",
  "Verify Aster Medicines formulation details or submit batch, packaging defect, or pharmacovigilance reports directly to our Quality Assurance team.",
  "/product-issues"
);

export default async function ProductIssuesPage() {
  const products = await getCatalogueProducts();
  const summaries = products.map((product) => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    category: product.category,
    storageConditions: product.storageConditions,
    shelfLife: product.shelfLife,
  }));

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", item: "/" },
          { name: "Batch Verification & Product Issues", item: "/product-issues" },
        ]}
      />
      <ProductIssuesContent products={summaries} />
    </>
  );
}
