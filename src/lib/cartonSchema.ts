import { z } from 'zod';
import { sanitizeAssetPath, sanitizeUrl } from '@/lib/inputSecurity';
import { containerFills, containerGlasses, containerKinds } from '@/data/productContainers';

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

export const containerSchema = z.object({
  kind: z.enum(containerKinds),
  sizeMl: z.number().finite().min(0.1).max(500),
  diameterMm: z.number().finite().min(3).max(200).optional(),
  heightMm: z.number().finite().min(10).max(400).optional(),
  glass: z.enum(containerGlasses).optional(),
  fill: z.enum(containerFills).optional(),
  accentColor: z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #1f6fd1.').optional(),
  label: artwork,
  labelWidthMm: z.number().finite().min(1).max(1000).optional(),
  labelHeightMm: z.number().finite().min(1).max(400).optional(),
  packLabel: z.string().trim().max(100).optional(),
}).strict().nullable().optional();

const variantImageSchema = z.string().min(1).max(2048).transform((value) => {
  const safeUrl = sanitizeUrl(value, 2048);
  if (safeUrl) return safeUrl;
  return sanitizeAssetPath(value, 2048);
}).refine((value) => Boolean(value), 'Invalid image URL');

export const packVariantsSchema = z.array(
  z.object({
    name: z.string().trim().max(200).optional(),
    label: z.string().trim().min(1, 'Pack size label is required').max(100),
    price: z.preprocess(
      (value) => (value === '' || value === null || value === undefined ? undefined : Number(value)),
      z.number().finite().min(0).max(100000000).optional()
    ),
    stock: z.preprocess(
      (value) => (value === '' || value === null || value === undefined ? undefined : Number(value)),
      z.number().int().min(0).max(1000000).optional()
    ),
    images: z.array(variantImageSchema).max(20).optional().default([]),
    carton: cartonSchema,
    container: containerSchema,
  }).strict()
).max(20);
