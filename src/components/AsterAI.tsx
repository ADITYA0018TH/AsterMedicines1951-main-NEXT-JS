'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

type Product = {
  name: string;
  path: string;
  composition?: string;
  strengthVariants?: string[];
  packagingOptions?: string[];
  storageConditions?: string;
  shelfLife?: string;
};

export default function AsterAI() {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [message, setMessage] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [busy, setBusy] = useState(false);

  if (process.env.NEXT_PUBLIC_ASTER_AI_ENABLED !== 'true') return null;

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !question.trim()) return;
    setBusy(true);
    setProducts([]);
    setMessage('');
    try {
      const response = await fetch('/api/aster-ai/catalogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim() }),
        signal: AbortSignal.timeout(8000),
      });
      if (response.status === 429) {
        setMessage('Too many searches. Please try again shortly.');
        return;
      }
      if (!response.ok) throw new Error('Catalogue unavailable');
      const data = await response.json() as { products: Product[]; message: string };
      setProducts(data.products);
      setMessage(data.message);
    } catch {
      setMessage('Catalogue unavailable. Please contact Aster Medicines.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="fixed bottom-5 right-5 z-50 max-w-[90vw] rounded-xl bg-white p-4 text-black shadow-xl">
      <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open}>ASTER AI</button>
      {open && (
        <form className="mt-3 flex w-72 max-w-full flex-col gap-3" onSubmit={search}>
          <label htmlFor="aster-ai-question">Search product or composition</label>
          <input id="aster-ai-question" value={question} onChange={event => setQuestion(event.target.value)}
            maxLength={500} className="rounded border p-2" />
          <button disabled={busy || !question.trim()} type="submit">{busy ? 'Searching…' : 'Search'}</button>
          <div className="max-h-80 overflow-auto" aria-live="polite" aria-busy={busy}>
            {products.map(product => (
              <section key={product.path} className="border-b py-2">
                <Link href={product.path} className="font-semibold underline">{product.name}</Link>
                {product.composition && <p>{product.composition}</p>}
                {!!product.strengthVariants?.length && <p>Strength: {product.strengthVariants.join(', ')}</p>}
                {!!product.packagingOptions?.length && <p>Pack: {product.packagingOptions.join(', ')}</p>}
                {product.storageConditions && <p>Storage: {product.storageConditions}</p>}
                {product.shelfLife && <p>Shelf life: {product.shelfLife}</p>}
              </section>
            ))}
            <p>{message}</p>
          </div>
        </form>
      )}
    </aside>
  );
}
