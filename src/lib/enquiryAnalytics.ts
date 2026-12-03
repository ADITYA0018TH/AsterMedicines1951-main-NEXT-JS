export type EnquiryType = "general" | "enquiry" | "formulary" | "sample" | "bulk";

type Event = "generate_lead" | "sample_request" | "catalogue_download" | "specification_download" | "whatsapp_enquiry_click";
type Parameters = { enquiry_type?: EnquiryType; product_id?: string; product_count?: number };

export function trackWebsiteEvent(event: Event, parameters: Parameters) {
  if (typeof window === "undefined" || !process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) return;
  const analytics = window as Window & { gtag?: (command: "event", event: Event, params: Parameters) => void };
  try {
    analytics.gtag?.("event", event, parameters);
  } catch {
    // Analytics availability must not affect a completed form submission or file download.
  }
}
