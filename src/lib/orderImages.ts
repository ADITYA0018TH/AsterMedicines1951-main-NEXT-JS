import { v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'crypto';

/**
 * Order photos hold party names, numbers and prices, so they are stored as
 * Cloudinary "authenticated" assets: the plain URL does not work, only a
 * signed URL that the admin API hands out.
 */
const FOLDER = 'aster-medicines/orders';

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export function isImageStorageEnabled(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET
  );
}

/** Upload an order photo. Returns the public_id, or throws. */
export async function uploadOrderImage(base64: string, mimeType: string): Promise<string> {
  const result = await cloudinary.uploader.upload(`data:${mimeType};base64,${base64}`, {
    folder: FOLDER,
    public_id: randomUUID(),
    type: 'authenticated',
    resource_type: 'image',
    overwrite: false,
  });
  return result.public_id;
}

/** Signed URL for an admin to view the photo. */
export function orderImageUrl(publicId: string | undefined): string | undefined {
  if (!publicId || !isImageStorageEnabled()) return undefined;
  return cloudinary.url(publicId, { type: 'authenticated', sign_url: true, secure: true, resource_type: 'image' });
}

export async function deleteOrderImage(publicId: string | undefined): Promise<void> {
  if (!publicId || !isImageStorageEnabled()) return;
  try {
    await cloudinary.uploader.destroy(publicId, { type: 'authenticated', resource_type: 'image' });
  } catch (error) {
    console.error('Failed to delete order image:', error);
  }
}

/** Replace the stored public_id with a viewable URL before sending an order to the browser. */
export function withImageUrl<T extends { imagePublicId?: string }>(order: T): Omit<T, 'imagePublicId'> & { imageUrl?: string } {
  const { imagePublicId, ...rest } = order;
  return { ...rest, imageUrl: orderImageUrl(imagePublicId) };
}
