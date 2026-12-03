import JsonLd from "@/components/JsonLd";
import { pageMetadata } from "@/lib/pageMetadata";
import type { Metadata } from "next";
import HomeContent from "@/components/HomeContent";
import { faqStructuredData, organizationStructuredData, websiteStructuredData } from "@/data/structuredData";

export const metadata: Metadata = pageMetadata(
    "Aster Medicines | Pharmaceutical Manufacturer in Bihar",
    "Explore injections, syrups and baby care products from Aster Medicines. Contact our Patna office for bulk orders and third-party manufacturing in Hajipur, Bihar.",
    "/"
);

export default function Home() {
  const combinedStructuredData = {
    "@context": "https://schema.org",
    "@graph": [organizationStructuredData, websiteStructuredData, { ...faqStructuredData, mainEntity: faqStructuredData.mainEntity.slice(0, 5) }]
  };

  return (
    <>
      <JsonLd data={combinedStructuredData} />
      <HomeContent />
    </>
  );
}