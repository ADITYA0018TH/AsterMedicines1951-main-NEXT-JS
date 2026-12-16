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

// Served as cached HTML; ContactContent reads ?request=, ?product= etc. in the browser.
export default function ContactPage() {
    return (
        <>
            <JsonLd data={{ "@context": "https://schema.org", "@graph": [organizationStructuredData, localBusinessStructuredData, patnaOfficeStructuredData] }} />
            <BreadcrumbJsonLd
                items={[
                    { name: "Home", item: "/" },
                    { name: "Contact Us", item: "/contact" },
                ]}
            />
            <ContactContent />
        </>
    );
}
