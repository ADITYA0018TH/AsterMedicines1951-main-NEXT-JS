import { z } from 'zod';

const dimension = z.number().finite().min(0.1).max(5000);
const artwork = z.string().trim().max(2048).refine(value => {
  try {
    const origin = 'https://astermedicines.com';
    const url = new URL(value, origin);
    return (value.startsWith('/') && url.origin === origin)
      || (url.protocol === 'https:' && url.hostname === 'res.cloudinary.com');
  } catch {
    return false;
  }
}, 'Use an uploaded carton panel image.');

export const cartonSchema = z.object({
  lengthMm: dimension,
  breadthMm: dimension,
  heightMm: dimension,
  packLabel: z.string().trim().max(100).optional(),
  faces: z.object({
    front: artwork,
    back: artwork.optional(),
    left: artwork.optional(),
    right: artwork.optional(),
    top: artwork.optional(),
    bottom: artwork.optional(),
  }).strict(),
}).strict().nullable().optional();
