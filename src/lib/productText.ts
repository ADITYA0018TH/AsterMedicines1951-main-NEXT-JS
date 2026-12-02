import { z } from 'zod';
import { normalizeString } from '@/lib/inputSecurity';

const legacyEntities: Record<string, string> = {
  'amp': '&',
  'lt': '<',
  'gt': '>',
  'quot': '"',
  '#39': "'",
  '#x2f': '/',
  '#x60': '`',
  '#x3d': '=',
};

// Each save in the old editor could add another "amp;" to an existing entity.
export function decodeProductText(value: string): string {
  return value.replace(/&(?:amp;)*(amp|lt|gt|quot|#39|#x2f|#x60|#x3d);/gi,
    (_, entity: string) => legacyEntities[entity.toLowerCase()]);
}

const plainText = z.string().transform(decodeProductText)
  .transform(value => normalizeString(value, value.length));

export const requiredProductText = (maxLength: number) =>
  plainText.pipe(z.string().min(1).max(maxLength));

export const optionalProductText = (maxLength: number) =>
  plainText.pipe(z.string().max(maxLength)).optional().transform(value => value || undefined);
