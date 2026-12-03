import { getRecentPublishedPosts } from "@/lib/publicBlog";
import { pageMetadata } from "@/lib/pageMetadata";
import type { Metadata } from 'next';
import BlogListContent from '@/components/BlogListContent';

export const metadata: Metadata = pageMetadata(
    "Pharmaceutical Manufacturing Insights",
    "Read articles from Aster Medicines on pharmaceutical manufacturing, regulatory topics, product profiles and distribution in India.",
    "/blog"
);

export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const posts = await getRecentPublishedPosts().catch(error => {
    console.error("Could not load the initial blog listing", error);
    return undefined;
  });
  return <BlogListContent initialPosts={posts} />;
}
