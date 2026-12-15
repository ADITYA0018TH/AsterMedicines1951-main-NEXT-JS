"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Box, FileCheck2 } from "lucide-react";
import ProductCartonViewer from "@/components/ProductCartonViewer";
import { Button } from "@/components/ui/button";
import {
  dexamethasoneCarton,
  getProductCarton,
  phenovilCarton,
  type ProductCarton,
} from "@/data/productCartons";
import { getProductPath } from "@/lib/productSlug";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/product";
import { useLanguage } from "@/context/LanguageContext";

interface SpecsSectionProps {
  products?: Product[];
}

export default function SpecsSection({ products = [] }: SpecsSectionProps) {
  const { tx } = useLanguage();
  const interactiveCartons = useMemo(() => {
    const dynamicItems: { id: string; label: string; sub: string; carton: ProductCarton; href: string }[] = [];

    for (const product of products) {
      const explicitCarton = product.carton ?? getProductCarton(product);
      const variantWithCarton = product.packVariants?.find((v) => Boolean(v.carton));
      const resolvedCarton = explicitCarton ?? variantWithCarton?.carton ?? null;

      if (!resolvedCarton) continue;

      dynamicItems.push({
        id: product.id,
        label: product.name,
        sub:
          resolvedCarton.packLabel ||
          variantWithCarton?.label ||
          product.composition ||
          product.category,
        carton: resolvedCarton,
        href: getProductPath(product),
      });
    }

    if (dynamicItems.length > 0) {
      // Show featured products first so newly added featured 3D cartons lead the selector
      return dynamicItems.sort((a, b) => {
        const prodA = products.find((p) => p.id === a.id);
        const prodB = products.find((p) => p.id === b.id);
        return Number(Boolean(prodB?.featured)) - Number(Boolean(prodA?.featured));
      });
    }

    // Fallback when catalogue query returns no carton-configured items
    return [
      {
        id: "dexa",
        label: "A-Dexa 4 mg/mL",
        sub: "Dexamethasone Sodium Phosphate",
        carton: dexamethasoneCarton,
        href: "/products/dexamethasone-sodium-phosphate-injection-i-p",
      },
      {
        id: "phenovil",
        label: "Phenovil Injection",
        sub: "Pheniramine Maleate I.P.",
        carton: phenovilCarton,
        href: "/products/phenovil-injection",
      },
    ];
  }, [products]);

  const [selectedCartonIdx, setSelectedCartonIdx] = useState(0);
  const currentCarton = interactiveCartons[selectedCartonIdx] ?? interactiveCartons[0];

  const highlightedProducts = useMemo(() => {
    const featured = products.filter(p => p.featured);
    const pool = featured.length >= 4 ? featured : products;
    return pool.slice(0, 4);
  }, [products]);

  return (
    <section
      id="specifications"
      className="bg-secondary/35 dark:bg-neutral-950 py-20 sm:py-24 lg:py-28 border-b border-border"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Top Row: Live Interactive 360° Carton Lab + Procurement Specs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-brand-accent">
              <Box className="h-3.5 w-3.5" />
              <span>02 // {tx("Interactive 360° Packaging")}</span>
            </div>

            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground leading-[1.08]">
              {tx("Inspect Every Carton")}{" "}
              <span className="italic font-normal text-muted-foreground">
                {tx("Before You Order.")}
              </span>
            </h2>

            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              {tx("Rotate our real production cartons in 360°. Preparing a supplier qualification file or tender? Request batch COAs, COPP, and stability dossiers directly from our Hajipur QA team.")}
            </p>

            {/* Interactive Carton Selector */}
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
                {tx("Select Presentation")}
              </p>
              <div className="flex flex-wrap gap-2">
                {interactiveCartons.map((item, idx) => {
                  const active = idx === selectedCartonIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedCartonIdx(idx)}
                      className={cn(
                        "rounded-full px-4 py-2 text-xs sm:text-sm font-medium border transition-all",
                        active
                          ? "bg-foreground text-background border-foreground"
                          : "bg-background text-foreground border-border hover:border-brand-accent/60"
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-border pt-6 flex flex-wrap items-center gap-3">
              <Button
                asChild
                size="lg"
                className="rounded-full bg-brand-accent hover:bg-brand-accent/90 text-white font-semibold"
              >
                <Link href="/contact?manufacturing=hajipur#contact-form" className="gap-2">
                  <FileCheck2 className="h-4 w-4" />
                  {tx("Request QA Dossier")}
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="rounded-full">
                <Link href={currentCarton.href} className="gap-1.5">
                  {tx("Product Spec Sheet")}
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Right Live 3D Carton Box */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-3xl border border-border bg-background shadow-2xl shadow-black/5 dark:shadow-black/50">
              <div className="flex items-center justify-between border-b border-border px-5 py-3 text-xs font-mono">
                <span className="font-semibold text-foreground">
                  {currentCarton.label}
                </span>
                <span className="text-muted-foreground">
                  {currentCarton.sub}
                </span>
              </div>
              <ProductCartonViewer
                key={currentCarton.id}
                carton={currentCarton.carton}
                name={currentCarton.label}
              />
            </div>
          </div>
        </div>

        {/* Bottom Highlighted Catalogue Shelf */}
        {highlightedProducts.length > 0 && (
          <div className="border-t border-border pt-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-brand-accent mb-1">
                  {tx("Active Formulations")}
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
                  {tx("Featured Hospital & Trade Range")}
                </h3>
              </div>
              <Link
                href="/catalogue"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground hover:text-brand-accent transition-colors"
              >
                <span>{tx("Open Digital Catalogue")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-border">
              {highlightedProducts.map(product => (
                <Link
                  key={product.id}
                  href={getProductPath(product)}
                  className="group flex flex-col justify-between border-r border-b border-border bg-background p-5 transition-colors hover:bg-secondary/40"
                >
                  <div>
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-white mb-4 border border-border/60">
                      {product.images?.[0] ? (
                        <Image
                          src={product.images[0]}
                          alt={product.name}
                          fill
                          sizes="(max-width: 640px) 100vw, 25vw"
                          className="object-contain p-3 transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs font-mono text-muted-foreground">
                          {tx("Aster Formulation")}
                        </div>
                      )}
                    </div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-brand-accent mb-1 line-clamp-1">
                      {product.category}
                    </p>
                    <h4 className="font-display text-lg font-bold text-foreground line-clamp-2 group-hover:text-brand-accent transition-colors">
                      {product.name}
                    </h4>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    <span className="truncate">{product.dosage || tx("Pharmacopoeial Spec")}</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-foreground group-hover:text-brand-accent" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
