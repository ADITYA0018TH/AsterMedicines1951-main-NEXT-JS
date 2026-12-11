"use client";

import { useMemo, useState } from "react";
import { Link2, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export interface SizeLink {
  productId: string;
  label: string;
}

export interface LinkableProduct {
  id: string;
  name: string;
  slug?: string;
  images?: string[];
  sizeGroup?: string;
  packLabel?: string;
}

interface Props {
  productId?: string;
  sizeGroup?: string;
  products: LinkableProduct[];
  loading: boolean;
  packLabel: string;
  onPackLabelChange: (label: string) => void;
  links: SizeLink[];
  onChange: (links: SizeLink[]) => void;
  busy: boolean;
}

const fieldInputClass =
  "w-full px-4 py-3 h-auto rounded-lg bg-secondary border-border text-foreground focus-visible:border-brand-accent focus-visible:ring-1 focus-visible:ring-brand-accent focus-visible:ring-offset-0 placeholder:text-muted-foreground";

/** Links products that were uploaded separately for each size, so their pages link to each other. */
export default function LinkedSizesEditor({
  productId,
  sizeGroup,
  products,
  loading,
  packLabel,
  onPackLabelChange,
  links,
  onChange,
  busy,
}: Props) {
  const [query, setQuery] = useState("");
  const byId = useMemo(() => new Map(products.map(product => [product.id, product])), [products]);
  const linkedIds = new Set(links.map(link => link.productId));

  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return products
      .filter(product => product.id !== productId && !linkedIds.has(product.id))
      .filter(product => words.every(word => product.name.toLowerCase().includes(word)))
      .slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, products, productId, links]);

  const addLink = (product: LinkableProduct) => {
    onChange([...links, { productId: product.id, label: product.packLabel || "" }]);
    setQuery("");
  };

  const updateLabel = (id: string, label: string) =>
    onChange(links.map(link => (link.productId === id ? { ...link, label } : link)));

  return (
    <Card className="bg-secondary/50 border-border rounded-xl shadow-none">
      <CardHeader className="p-4 sm:p-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent/10 border border-brand-accent/20 text-brand-accent">
            <Link2 className="h-4 w-4" />
          </div>
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-sm font-semibold text-foreground leading-none">
                Link existing products as other sizes
              </CardTitle>
              {links.length > 0 && (
                <Badge variant="secondary" className="text-[11px] font-medium px-2 py-0">
                  {links.length} linked
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs text-muted-foreground">
              For sizes you already uploaded as separate products. Each keeps its own page, and the pages link to each other.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5 pt-0 sm:pt-0 space-y-4">
        <Separator className="bg-border" />

        <div>
          <Label htmlFor="own-pack-label" className="block mb-2 text-sm font-medium text-muted-foreground">
            This product&apos;s size
          </Label>
          <Input
            id="own-pack-label"
            maxLength={100}
            disabled={busy}
            value={packLabel}
            placeholder="e.g. 100 mL"
            className={fieldInputClass}
            onChange={e => onPackLabelChange(e.target.value)}
          />
        </div>

        {links.length > 0 && (
          <div className="space-y-2">
            <Label className="block text-sm font-medium text-muted-foreground">Linked sizes</Label>
            {links.map(link => {
              const product = byId.get(link.productId);
              return (
                <div
                  key={link.productId}
                  className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-border bg-background/60 p-2.5"
                >
                  <span className="flex-1 min-w-0 truncate text-sm font-medium text-foreground">
                    {product?.name || "Product not found"}
                  </span>
                  <Input
                    aria-label={`Size of ${product?.name || "linked product"}`}
                    maxLength={100}
                    disabled={busy}
                    value={link.label}
                    placeholder="Size, e.g. 200 mL"
                    className="sm:w-40 h-9 bg-secondary border-border"
                    onChange={e => updateLabel(link.productId, e.target.value)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => onChange(links.filter(item => item.productId !== link.productId))}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1 self-end sm:self-auto"
                  >
                    <X className="h-3.5 w-3.5" />
                    Unlink
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="link-product-search" className="block text-sm font-medium text-muted-foreground">
            Add a product
          </Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="link-product-search"
              disabled={busy || loading}
              value={query}
              placeholder={loading ? "Loading products…" : "Search products by name"}
              className={`${fieldInputClass} pl-9`}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
          {query.trim() && (
            <div className="rounded-lg border border-border bg-background divide-y divide-border">
              {results.length === 0 && (
                <p className="px-3 py-2.5 text-sm text-muted-foreground">No other products match.</p>
              )}
              {results.map(product => {
                const elsewhere = product.sizeGroup && product.sizeGroup !== sizeGroup;
                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={busy}
                    onClick={() => addLink(product)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-secondary"
                  >
                    <span className="min-w-0 truncate text-foreground">{product.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {elsewhere ? "Linked to other sizes, will move here" : "Link"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
