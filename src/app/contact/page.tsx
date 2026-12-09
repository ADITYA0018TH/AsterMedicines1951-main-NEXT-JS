import { manufacturingSections } from "@/lib/manufacturing";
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
    const { product, productId, request, manufacturing, subject: querySubject, message: queryMessage } = await searchParams;
    const prefix = request === "sample" ? "Request a sample of " : request === "enquiry" ? "Enquiry about " : "";
    const enquiryType = request === "formulary" || request === "sample" || request === "enquiry" ? request : "general";
    const trackedProductId = typeof productId === "string" && /^(?:[0-9]{1,6}|[a-f0-9]{24})$/i.test(productId) ? productId : undefined;
    const manufacturingPage = manufacturingSections.find(page => page.slug === manufacturing);
    const fallbackSubject = typeof querySubject === "string" && querySubject.trim() ? querySubject.trim().slice(0, 200) : "";
    const subject = manufacturingPage ? "Quotation request – " + manufacturingPage.link : request === "formulary" ? "Request for product formulary" : prefix && typeof product === "string" && product.trim() ? (prefix + product.trim()).slice(0, 200) : fallbackSubject;
    const initialMessage = typeof queryMessage === "string" && queryMessage.trim() ? queryMessage.trim().slice(0, 1500) : "";
    return (
        <>
            <JsonLd data={{ "@context": "https://schema.org", "@graph": [organizationStructuredData, localBusinessStructuredData, patnaOfficeStructuredData] }} />
            <BreadcrumbJsonLd
                items={[
                    { name: "Home", item: "/" },
                    { name: "Contact Us", item: "/contact" },
                ]}
            />
            <ContactContent key={`${subject}:${initialMessage.slice(0, 32)}`} initialSubject={subject} initialMessage={initialMessage} enquiryType={enquiryType} productId={trackedProductId} />
        </>
    );
}
