import { manufacturingSections, manufacturingPath } from "@/lib/manufacturing";
import type { MetadataRoute } from "next";
import { getAllProducts } from "@/lib/products";
import { getPackPages, getPackPath, getProductPath } from "@/lib/productSlug";
import { siteUrl } from "@/lib/pageMetadata";
import { isCertificateValid, isoCertificate } from "@/data/certifications";
import connectDB from "@/lib/db";
import BlogPost from "@/models/BlogPost";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = ["/", "/about", "/products", "/contact", "/blog", "/privacy-policy", ...(isCertificateValid(isoCertificate) ? ["/quality"] : []), ...manufacturingSections.map(p => manufacturingPath(p.slug))]
    .map(path => ({ url: new URL(path, siteUrl).href }));

  for (const product of await getAllProducts()) {
    pages.push({ url: siteUrl + getProductPath(product), lastModified: product.updatedAt });
    for (const { pack } of getPackPages((product.packLabels || []).map(label => ({ label })))) {
      pages.push({ url: siteUrl + getPackPath(product, pack), lastModified: product.updatedAt });
    }
  }

  try {
    await connectDB();
    const posts = await BlogPost.find({ published: true }, "slug updatedAt publishedAt").lean();
    for (const post of posts) {
      pages.push({ url: siteUrl + "/blog/" + post.slug, lastModified: post.updatedAt || post.publishedAt });
    }
  } catch (error) {
    console.error("Could not load blog entries for sitemap", error);
  }

  return [...new Map(pages.map(page => [page.url, page])).values()];
}
