/**
 * Optional AI order reader (Google Gemini).
 *
 * Provider: ANTHROPIC_API_KEY (Claude) first, else GEMINI_API_KEY.
 * Without either key everything still works: text orders are read by the
 * rule-based parser and photo orders are saved for manual entry.
 * With a key (free tier from https://aistudio.google.com/apikey), photos and
 * messy text are read by Gemini.
 */
import { parseOrderText, type ExtractedItem } from '@/lib/orderParser';
import { extractWithClaude, isClaudeEnabled } from '@/lib/orderClaude';

export interface ExtractionInput {
  text?: string;
  image?: { base64: string; mimeType: string };
  productNames?: string[];
}

export interface ExtractionResult {
  items: ExtractedItem[];
  extractedBy: 'rules' | 'gemini' | 'claude' | 'manual';
  /** Shown to the admin, e.g. "Photo saved — add items manually (no AI key)" */
  warning?: string;
}

export function isAIEnabled(): boolean {
  return isClaudeEnabled() || Boolean(process.env.GEMINI_API_KEY);
}

export function aiProviderName(): 'claude' | 'gemini' | null {
  if (isClaudeEnabled()) return 'claude';
  return process.env.GEMINI_API_KEY ? 'gemini' : null;
}

const PROMPT = `You read purchase orders that Indian pharma distributors send to a medicine manufacturer on WhatsApp.
The order may be typed text or a photo of a handwritten / printed list, in English, Hindi or Hinglish.
Return ONLY JSON: {"items":[{"name":string,"qty":number,"rate":number|null}]}
Rules:
- One entry per product line. Keep the product name with its strength as written (e.g. "Pipzact 4.5g").
- qty is the number of units ordered. Strength numbers like 4.5g, 2ml, 500mg are NOT qty.
- rate is the per-unit price only if the party wrote one, else null.
- Ignore greetings, signatures, addresses and dates.
- If unsure about a digit, give your best reading; never invent products.`;

async function extractWithGemini(input: ExtractionInput): Promise<ExtractedItem[]> {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const parts: Array<Record<string, unknown>> = [{ text: PROMPT }];
  if (input.productNames?.length) {
    parts.push({ text: `Known product names (prefer these spellings): ${input.productNames.slice(0, 400).join(', ')}` });
  }
  if (input.text) parts.push({ text: `Order message:\n${input.text}` });
  if (input.image) parts.push({ inline_data: { mime_type: input.image.mimeType, data: input.image.base64 } });

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY as string },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json' },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Gemini error ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }

  const data = await response.json();
  const text: string = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '';
  const parsed = JSON.parse(text.replace(/^```(?:json)?|```$/g, '').trim());
  const rawItems: unknown[] = Array.isArray(parsed?.items) ? parsed.items : [];

  return rawItems
    .map((item) => {
      const row = item as { name?: unknown; qty?: unknown; rate?: unknown };
      const qty = Number(row.qty);
      const rate = row.rate === null || row.rate === undefined ? undefined : Number(row.rate);
      return {
        rawName: String(row.name || '').trim().slice(0, 300),
        qty: Number.isFinite(qty) && qty > 0 ? qty : 0,
        rate: rate !== undefined && Number.isFinite(rate) && rate > 0 ? rate : undefined,
      };
    })
    .filter((item) => item.rawName);
}

export async function extractOrderItems(input: ExtractionInput): Promise<ExtractionResult> {
  if (isAIEnabled() && (input.image || input.text)) {
    try {
      if (isClaudeEnabled()) {
        return { items: await extractWithClaude(input), extractedBy: 'claude' };
      }
      return { items: await extractWithGemini(input), extractedBy: 'gemini' };
    } catch (error) {
      console.error('AI extraction failed, falling back to rules:', error);
      if (!input.text) {
        return { items: [], extractedBy: 'manual', warning: 'AI could not read the photo — add items manually.' };
      }
      const items = parseOrderText(input.text);
      return { items, extractedBy: 'rules', warning: 'AI failed, read with basic rules — please check.' };
    }
  }

  if (input.text) {
    return {
      items: parseOrderText(input.text),
      extractedBy: 'rules',
      warning: input.image ? 'Photo not read (no AI key) — only the caption text was used.' : undefined,
    };
  }

  return {
    items: [],
    extractedBy: 'manual',
    warning: 'Photo order saved. Reading photos needs ANTHROPIC_API_KEY or GEMINI_API_KEY — add items manually for now.',
  };
}
