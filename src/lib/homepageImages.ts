import connectDB from "@/lib/db";
import Settings from "@/models/Settings";
import type { HomepageImages } from "@/data/homepageImages";

/**
 * Reads the admin-chosen homepage photos on the server, so the first HTML already
 * holds the right hero image. Fetching them in the browser after hydration swapped
 * the hero src late and made it the slowest paint on the page (mobile LCP ~8 s).
 */
export async function getHomepageImages(): Promise<HomepageImages> {
  try {
    await connectDB();
    const doc = await Settings.findOne({}, { homepageImages: 1 }).lean<{ homepageImages?: HomepageImages }>();
    const images = doc?.homepageImages;
    if (!images) return {};
    // Plain objects only: this crosses into client components.
    return JSON.parse(JSON.stringify(images)) as HomepageImages;
  } catch (error) {
    console.error("Error loading homepage images:", error);
    return {};
  }
}
