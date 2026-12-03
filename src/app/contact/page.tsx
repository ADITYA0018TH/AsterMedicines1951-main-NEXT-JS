import JsonLd from "@/components/JsonLd";
import { pageMetadata } from "@/lib/pageMetadata";
import type { Metadata } from "next";
import ContactContent from "@/components/ContactContent";
import { organizationStructuredData, patnaOfficeStructuredData, localBusinessStructuredData } from "@/data/structuredData";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";

export const metadata: Metadata = pageMetadata(
    "Contact Our Patna Office and Hajipur Factory",
    "Find addresses and contact details for Aster Medicines in Bihar. Enquire about product availability, bulk orders and third-party pharmaceutical manufacturing.",
    "/contact"
);

export default async function ContactPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const { product, request } = await searchParams;
    const prefix = request === "sample" ? "Request a sample of " : request === "enquiry" ? "Enquiry about " : "";
    const subject = prefix && typeof product === "string" && product.trim() ? (prefix + product.trim()).slice(0, 200) : "";
    return (
        <>
            <JsonLd data={{ "@context": "https://schema.org", "@graph": [organizationStructuredData, localBusinessStructuredData, patnaOfficeStructuredData] }} />
            <BreadcrumbJsonLd
                items={[
                    { name: "Home", item: "/" },
                    { name: "Contact Us", item: "/contact" },
                ]}
            />
            <ContactContent key={subject} initialSubject={subject} />
        </>
    );
}
