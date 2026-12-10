import type { Metadata } from "next";
import AdminWhatsAppContent from "@/components/AdminWhatsAppContent";

export const metadata: Metadata = {
    title: "WhatsApp Number - Aster Medicines PVT LTD",
    description: "Connect the business WhatsApp number for automatic orders.",
    robots: { index: false, follow: false },
};

export default function AdminWhatsAppPage() {
    return <AdminWhatsAppContent />;
}
