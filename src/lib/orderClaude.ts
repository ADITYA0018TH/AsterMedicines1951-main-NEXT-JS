/**
 * Claude order reader (Anthropic API). Used when ANTHROPIC_API_KEY is set.
 * Reads typed text, photos (JPEG / PNG / WebP / GIF) and PDFs.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import type { ExtractedItem } from '@/lib/orderParser';
import type { ExtractionInput } from '@/lib/orderAI';

const OrderSchema = z.object({
  items: z.array(
    z.object({
      name: z.string(),
      qty: z.number(),
      rate: z.number().nullable(),
    })
  ),
});

const SYSTEM = `You read purchase orders that Indian pharma distributors send to a medicine manufacturer on WhatsApp.
The order may be typed text, a photo of a handwritten or printed list, or a PDF, in English, Hindi or Hinglish.
Return one entry per product line:
- name: the product name with its strength as written (e.g. "Pipzact 4.5g"). Prefer the spelling from the known product list when it is clearly the same product.
- qty: the number of units ordered. Strength numbers like 4.5g, 2ml, 500mg are never the qty. Use 0 if no quantity is written.
- rate: the per-unit price only if the party wrote one, else null.
Ignore greetings, signatures, addresses, dates and totals. If a digit is unclear, give your best reading. Never invent products that are not on the order.`;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
type ImageType = (typeof IMAGE_TYPES)[number];

export function isClaudeEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 90_000 });
  return client;
}

export async function extractWithClaude(input: ExtractionInput): Promise<ExtractedItem[]> {
  const content: Anthropic.ContentBlockParam[] = [];

  if (input.image) {
    const mime = input.image.mimeType;
    if (mime === 'application/pdf') {
      content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: input.image.base64 } });
    } else if ((IMAGE_TYPES as readonly string[]).includes(mime)) {
      content.push({ type: 'image', source: { type: 'base64', media_type: mime as ImageType, data: input.image.base64 } });
    } else {
      throw new Error(`Claude cannot read ${mime} files (send JPEG, PNG, WebP or PDF)`);
    }
  }

  const textParts: string[] = [];
  if (input.productNames?.length) textParts.push(`Known product names: ${input.productNames.slice(0, 400).join(', ')}`);
  textParts.push(input.text ? `Order message:\n${input.text}` : 'Read the order in the attached file.');
  content.push({ type: 'text', text: textParts.join('\n\n') });

  const response = await getClient().messages.parse({
    model: process.env.ANTHROPIC_ORDER_MODEL || 'claude-opus-5-5',
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: 'medium', format: zodOutputFormat(OrderSchema) },
    messages: [{ role: 'user', content }],
  });

  if (response.stop_reason === 'refusal') throw new Error('Claude declined to read this order');
  if (!response.parsed_output) throw new Error(`Claude returned no order data (stop: ${response.stop_reason})`);

  return response.parsed_output.items
    .map((row) => ({
      rawName: row.name.trim().slice(0, 300),
      qty: Number.isFinite(row.qty) && row.qty > 0 ? row.qty : 0,
      rate: row.rate !== null && Number.isFinite(row.rate) && row.rate > 0 ? row.rate : undefined,
    }))
    .filter((item) => item.rawName);
}
