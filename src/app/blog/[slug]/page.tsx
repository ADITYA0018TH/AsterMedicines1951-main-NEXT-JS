import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlogPostContent from "@/components/BlogPostContent";
import { pageMetadata } from "@/lib/pageMetadata";
import { getPublishedPost } from "@/lib/publicBlog";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPublishedPost((await params).slug);
  if (!post) notFound();
  const metadata = pageMetadata(post.metaTitle || post.title, post.metaDescription || post.excerpt,
    `/blog/${post.slug}`, post.coverImage || undefined);
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: post.publishedAt || post.createdAt,
      modifiedTime: post.updatedAt,
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const post = await getPublishedPost((await params).slug);
  if (!post) notFound();
  return <BlogPostContent post={post} />;
}
