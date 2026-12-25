import JsonLd from "@/components/JsonLd";
import { pageMetadata } from "@/lib/pageMetadata";
import type { Metadata } from "next";
import HomeContent from "@/components/HomeContent";
import { faqStructuredData, organizationStructuredData, websiteStructuredData } from "@/data/structuredData";
import { getCatalogueProducts } from "@/lib/products";
import { getHomepageImages } from "@/lib/homepageImages";

export const revalidate = 3600;

export const metadata: Metadata = pageMetadata(
  "Aster Medicines | Pharmaceutical Manufacturer in Bihar",
  "Explore injections, syrups and baby care products from Aster Medicines. Contact our Patna office for bulk orders and third-party manufacturing in Hajipur, Bihar.",
  "/"
);

export default async function Home() {
  const [allProducts, homepageImages] = await Promise.all([getCatalogueProducts(), getHomepageImages()]);
  const featuredPool = allProducts.filter((p) => p.featured);
  const products = (featuredPool.length >= 4 ? featuredPool : allProducts).slice(0, 4);
  const combinedStructuredData = {
    "@context": "https://schema.org",
    "@graph": [
      organizationStructuredData,
      websiteStructuredData,
      { ...faqStructuredData, mainEntity: faqStructuredData.mainEntity.slice(0, 5) },
    ],
  };

  return (
    <>
      <JsonLd data={combinedStructuredData} />
      <HomeContent products={products} homepageImages={homepageImages} />
    </>
  );
}
