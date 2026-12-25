"use client";

import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Layers, PackagePlus, Trash2 } from "lucide-react";
import CartonEditor from "@/components/CartonEditor";
import ContainerEditor from "@/components/ContainerEditor";
import ImageDropzone from "@/components/ImageDropzone";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import type { ProductPackVariant } from "@/types/product";

interface Props {
  variants: ProductPackVariant[];
  onChange: (variants: ProductPackVariant[]) => void;
  busy: boolean;
  onUploadChange: (busy: boolean) => void;
  initialIndex?: number;
}

const fieldInputClass =
  "w-full px-4 py-3 h-auto rounded-lg bg-secondary border-border text-foreground focus-visible:border-brand-accent focus-visible:ring-1 focus-visible:ring-brand-accent focus-visible:ring-offset-0 placeholder:text-muted-foreground";

export default function PackVariantsEditor({
  variants,
  onChange,
  busy,
  onUploadChange,
  initialIndex,
}: Props) {
  const [activeIndex, setActiveIndex] = useState(initialIndex ?? 0);
  const cardRef = useRef<HTMLDivElement>(null);
  // Opened from a packing's row in the product list: bring that packing into view.
  useEffect(() => {
    if (initialIndex === undefined) return;
    const timer = window.setTimeout(() => cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
    return () => window.clearTimeout(timer);
  }, [initialIndex]);
  const enabled = variants.length > 0;
  const safeIndex = Math.min(activeIndex, Math.max(variants.length - 1, 0));
  const current = variants[safeIndex];

  const handleToggle = (checked: boolean) => {
    if (checked) {
      setActiveIndex(0);
      onChange([{ label: "", images: [], carton: null }]);
    } else {
      setActiveIndex(0);
      onChange([]);
    }
  };

  const updateCurrent = (patch: Partial<ProductPackVariant>) => {
    const next = variants.map((item, idx) =>
      idx === safeIndex ? { ...item, ...patch } : item
    );
    onChange(next);
  };

  const addVariant = () => {
    const nextIndex = variants.length;
    onChange([...variants, { label: "", images: [], carton: null }]);
    setActiveIndex(nextIndex);
  };

  const removeCurrent = () => {
    const next = variants.filter((_, idx) => idx !== safeIndex);
    onChange(next);
    setActiveIndex(Math.max(0, safeIndex - 1));
  };

  return (
    <Card ref={cardRef} className="bg-secondary/50 border-border rounded-xl shadow-none">
      <CardHeader className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent/10 border border-brand-accent/20 text-brand-accent">
              <Layers className="h-4 w-4" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-sm font-semibold text-foreground leading-none">
                  Different Packings
                </CardTitle>
                {enabled && (
                  <Badge variant="secondary" className="text-[11px] font-medium px-2 py-0">
                    {variants.length} {variants.length === 1 ? "packing" : "packings"}
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Add each pack size (e.g. 100 mL, 170 mL, 1 g). Every packing gets its own product page
              </CardDescription>
            </div>
          </div>

          <Switch
            id="different-packings-toggle"
            aria-label="Enable different packings"
            checked={enabled}
            disabled={busy}
            onCheckedChange={handleToggle}
          />
        </div>
      </CardHeader>

      {enabled && current && (
        <CardContent className="p-4 sm:p-5 pt-0 sm:pt-0 space-y-5">
          <Separator className="bg-border" />

          {/* Pack Selector Pills + Add/Remove Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {variants.map((variant, idx) => {
                const isSelected = idx === safeIndex;
                return (
                  <Button
                    key={idx}
                    type="button"
                    size="sm"
                    variant={isSelected ? "default" : "outline"}
                    disabled={busy}
                    onClick={() => setActiveIndex(idx)}
                    className={
                      isSelected
                        ? "rounded-full bg-brand-accent hover:bg-brand-accent/90 text-white"
                        : "rounded-full border-border"
                    }
                  >
                    {variant.label.trim() || `Packing ${idx + 1}`}
                  </Button>
                );
              })}

              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy || variants.length >= 20}
                onClick={addVariant}
                className="rounded-full gap-1.5"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                Add Packing
              </Button>
            </div>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={removeCurrent}
              className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </Button>
          </div>

          {/* Active Packing Fields */}
          <div>
            <Label
              htmlFor={`pack-name-${safeIndex}`}
              className="block mb-2 text-sm font-medium text-muted-foreground"
            >
              Product name for this packing (optional)
            </Label>
            <Input
              id={`pack-name-${safeIndex}`}
              maxLength={200}
              disabled={busy}
              value={current.name ?? ""}
              placeholder="e.g. Astone TX Syrup 200 mL"
              className={fieldInputClass}
              onChange={e => updateCurrent({ name: e.target.value })}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Shown as the heading of this packing&apos;s page. Leave empty to use the product name with the pack size.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label
                htmlFor={`pack-label-${safeIndex}`}
                className="block mb-2 text-sm font-medium text-muted-foreground"
              >
                Pack size / label
              </Label>
              <Input
                id={`pack-label-${safeIndex}`}
                maxLength={100}
                required
                disabled={busy}
                value={current.label}
                placeholder="e.g. 170 mL"
                className={fieldInputClass}
                onChange={e => updateCurrent({ label: e.target.value })}
              />
            </div>

            <div>
              <Label
                htmlFor={`pack-price-${safeIndex}`}
                className="block mb-2 text-sm font-medium text-muted-foreground"
              >
                Price ₹ (optional)
              </Label>
              <Input
                id={`pack-price-${safeIndex}`}
                type="number"
                step="0.01"
                min="0"
                disabled={busy}
                value={current.price ?? ""}
                placeholder="Default price"
                className={fieldInputClass}
                onChange={e =>
                  updateCurrent({
                    price: e.target.value === "" ? undefined : Number(e.target.value),
                  })
                }
              />
            </div>

            <div>
              <Label
                htmlFor={`pack-stock-${safeIndex}`}
                className="block mb-2 text-sm font-medium text-muted-foreground"
              >
                Stock (optional)
              </Label>
              <Input
                id={`pack-stock-${safeIndex}`}
                type="number"
                min="0"
                disabled={busy}
                value={current.stock ?? ""}
                placeholder="Default stock"
                className={fieldInputClass}
                onChange={e =>
                  updateCurrent({
                    stock: e.target.value === "" ? undefined : Number(e.target.value),
                  })
                }
              />
            </div>
          </div>

          <div className="p-4 bg-background/60 rounded-xl border border-border">
            <Label className="flex items-center gap-2 mb-3 text-sm font-medium text-muted-foreground">
              <ImageIcon className="w-4 h-4" />
              Images for {current.label.trim() || `Packing ${safeIndex + 1}`}
            </Label>
            <ImageDropzone
              key={`pack-images-${safeIndex}`}
              existingImages={current.images || []}
              onImagesUploaded={urls => updateCurrent({ images: urls })}
              maxFiles={10}
            />
          </div>

          <CartonEditor
            key={`pack-carton-${safeIndex}`}
            carton={current.carton ?? null}
            onChange={carton => updateCurrent({ carton })}
            busy={busy}
            onUploadChange={onUploadChange}
          />

          <ContainerEditor
            key={`pack-container-${safeIndex}`}
            idPrefix={`pack-container-${safeIndex}`}
            container={current.container ?? null}
            onChange={container => updateCurrent({ container })}
            busy={busy}
            onUploadChange={onUploadChange}
          />
        </CardContent>
      )}
    </Card>
  );
}
