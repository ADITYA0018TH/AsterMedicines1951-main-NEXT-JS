import type { Metadata } from "next";
import AdminOrdersContent from "@/components/AdminOrdersContent";

export const metadata: Metadata = {
    title: "WhatsApp Orders - Aster Medicines PVT LTD",
    description: "Enter, review, approve and export party orders received on WhatsApp.",
    robots: {
        index: false,
        follow: false,
    },
};

export default function AdminOrdersPage() {
    return <AdminOrdersContent />;
}
