import { cache } from "react";
import connectDB from "@/lib/db";
import BlogPost, { type IBlogPost } from "@/models/BlogPost";

function articleSummary(post: IBlogPost) {
  return {
    _id: post._id.toString(),
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    category: post.category,
    author: post.author,
    tags: [...post.tags],
    coverImage: post.coverImage,
    downloadImage: post.downloadImage,
    allowImageDownload: post.allowImageDownload,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt?.toISOString(),
    publishedAt: post.publishedAt?.toISOString(),
  };
}

export async function getRecentPublishedPosts() {
  await connectDB();
  const posts = await BlogPost.find({ published: true }, "-content")
    .sort({ publishedAt: -1, createdAt: -1 }).limit(20);
  return posts.map(articleSummary);
}

export const getPublishedPost = cache(async (slug: string) => {
  await connectDB();
  const post = await BlogPost.findOne({ slug, published: true });
  if (!post) return null;
  return {
    ...articleSummary(post),
    content: post.content,
    metaTitle: post.metaTitle,
    metaDescription: post.metaDescription,
  };
});
