import type { Metadata } from "next";

export const siteUrl = "https://astermedicines.com";
export const siteName = "Aster Medicines Pvt Ltd";

export function pageMetadata(title: string, description: string, path: string, image = "/og-image.webp"): Metadata {
  const url = new URL(path, siteUrl).href;
  const brandedTitle = /aster medicines/i.test(title) ? title : `${title} | ${siteName}`;
  return {
    title: { absolute: brandedTitle },
    description,
    alternates: { canonical: url },
    robots: { "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    openGraph: { type: "website", siteName, locale: "en_IN", title: brandedTitle, description, url, images: [image] },
    twitter: { card: "summary_large_image", title: brandedTitle, description, images: [image] },
  };
}
