import { pageMetadata } from "@/lib/pageMetadata";
import type { Metadata } from "next";
import AboutContent from "@/components/AboutContent";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";

export const metadata: Metadata = pageMetadata(
    "Company Profile and Manufacturing Plant",
    "Meet the team behind Aster Medicines and learn about our pharmaceutical manufacturing plant in Hajipur and registered office in Patna, Bihar.",
    "/about"
);

export default function AboutPage() {
    return (
        <>
            <BreadcrumbJsonLd
                items={[
                    { name: "Home", item: "/" },
                    { name: "About Aster Medicines", item: "/about" },
                ]}
            />
            <AboutContent />
        </>
    );
}
