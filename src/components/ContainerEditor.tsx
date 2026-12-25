"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Check, FlaskConical, Palette, Ruler, ScanLine, Tag } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ImageUpload } from "@/components/ui/ImageUpload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  accentSwatches,
  defaultAccentColor,
  standardContainerSize,
  type ContainerFill,
  type ContainerGlass,
  type ContainerKind,
  type ProductContainer,
} from "@/data/productContainers";
import { readPrintSize } from "@/lib/labelPrintSize";

const ProductContainerViewer = dynamic(() => import("@/components/ProductContainerViewer"), { ssr: false });

interface Props {
  container: ProductContainer | null;
  onChange: (value: ProductContainer | null) => void;
  busy: boolean;
  onUploadChange: (busy: boolean) => void;
  /** Keeps field ids unique when several editors are on the page. */
  idPrefix?: string;
}

const fieldInputClass =
  "w-full px-4 py-3 h-auto rounded-lg bg-secondary border-border text-foreground focus-visible:border-brand-accent focus-visible:ring-1 focus-visible:ring-brand-accent focus-visible:ring-offset-0 placeholder:text-muted-foreground";
const selectClass =
  "w-full h-11 rounded-lg bg-secondary border-border text-foreground focus:ring-1 focus:ring-brand-accent focus:border-brand-accent focus:ring-offset-0";
const labelClass = "flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground";

function optionalNumber(value: string) {
  const number = Number(value);
  return value.trim() && Number.isFinite(number) && number > 0 ? number : undefined;
}

export default function ContainerEditor({ container, onChange, busy, onUploadChange, idPrefix = "container" }: Props) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const standard = container ? standardContainerSize(container.kind, container.sizeMl || 1) : null;
  const accent = container ? container.accentColor || defaultAccentColor[container.kind] : "";
  const [sizeNote, setSizeNote] = useState("");
  const diameter = container ? container.diameterMm ?? standard?.diameterMm ?? 0 : 0;
  const circumference = Math.round(Math.PI * diameter * 10) / 10;
  const update = (changes: Partial<ProductContainer>) => {
    if (!container) return;
    const next = { ...container, ...changes };
    for (const key of Object.keys(changes) as (keyof ProductContainer)[]) {
      if (next[key] === undefined) delete next[key];
    }
    onChange(next);
  };

  return (
    <Card className="bg-secondary/50 border-border rounded-xl shadow-none">
      <CardHeader className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent/10 border border-brand-accent/20 text-brand-accent">
              <FlaskConical className="h-4 w-4" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <CardTitle className="text-sm font-semibold text-foreground leading-none">
                3D Ampoule / Vial
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Wrap the label round a 3D ampoule or vial on the product page
              </CardDescription>
            </div>
          </div>

          <Switch
            id={id("enabled")}
            aria-label="Show a 3D ampoule or vial on the product page"
            checked={!!container}
            disabled={busy}
            onCheckedChange={checked => onChange(checked ? { kind: "ampoule", sizeMl: 2, label: "" } : null)}
          />
        </div>
      </CardHeader>

      {container && (
        <CardContent className="p-4 sm:p-5 pt-0 sm:pt-0 space-y-5">
          <Separator className="bg-border" />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor={id("kind")} className={labelClass}><FlaskConical className="w-4 h-4" />Container</Label>
              <Select value={container.kind} disabled={busy}
                onValueChange={value => update({ kind: value as ContainerKind, accentColor: undefined, diameterMm: undefined, heightMm: undefined })}>
                <SelectTrigger id={id("kind")} className={selectClass}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ampoule">Ampoule</SelectItem>
                  <SelectItem value="vial">Vial (rubber stopper and flip-off cap)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={id("size")} className={labelClass}><Ruler className="w-4 h-4" />Fill volume (mL)</Label>
              <Input id={id("size")} type="number" min="0.1" max="500" step="any" required disabled={busy}
                placeholder="2" value={container.sizeMl || ""} className={fieldInputClass}
                onChange={event => update({ sizeMl: Number(event.target.value) })} />
            </div>
            <div>
              <Label htmlFor={id("glass")} className={labelClass}>Glass</Label>
              <Select value={container.glass ?? "clear"} disabled={busy}
                onValueChange={value => update({ glass: value === "clear" ? undefined : value as ContainerGlass })}>
                <SelectTrigger id={id("glass")} className={selectClass}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="clear">Clear glass</SelectItem>
                  <SelectItem value="amber">Amber glass</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={id("fill")} className={labelClass}>Contents</Label>
              <Select value={container.fill ?? "liquid"} disabled={busy}
                onValueChange={value => update({ fill: value === "liquid" ? undefined : value as ContainerFill })}>
                <SelectTrigger id={id("fill")} className={selectClass}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="liquid">Solution (liquid)</SelectItem>
                  <SelectItem value="powder">Dry powder</SelectItem>
                  <SelectItem value="empty">Show empty</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor={id("diameter")} className={labelClass}><Ruler className="w-4 h-4" />Glass diameter (mm, optional)</Label>
              <Input id={id("diameter")} type="number" min="3" max="200" step="any" disabled={busy}
                placeholder={standard ? `Standard ${standard.diameterMm}` : ""} value={container.diameterMm ?? ""}
                className={fieldInputClass} onChange={event => update({ diameterMm: optionalNumber(event.target.value) })} />
            </div>
            <div>
              <Label htmlFor={id("height")} className={labelClass}><Ruler className="w-4 h-4" />Glass height (mm, optional)</Label>
              <Input id={id("height")} type="number" min="10" max="400" step="any" disabled={busy}
                placeholder={standard ? `Standard ${standard.heightMm}` : ""} value={container.heightMm ?? ""}
                className={fieldInputClass} onChange={event => update({ heightMm: optionalNumber(event.target.value) })} />
            </div>
          </div>

          <div>
            <span className={labelClass}>
              <Palette className="w-4 h-4" />
              {container.kind === "vial" ? "Flip-off cap colour" : "Neck band colour"}
            </span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={container.kind === "vial" ? "Flip-off cap colour" : "Neck band colour"}>
              {accentSwatches.map(swatch => {
                const selected = accent.toLowerCase() === swatch.value;
                return (
                  <button key={swatch.value} type="button" role="radio" aria-checked={selected} title={swatch.name}
                    aria-label={swatch.name} disabled={busy} onClick={() => update({ accentColor: swatch.value })}
                    className="grid h-8 w-8 place-items-center rounded-full border border-border shadow-sm transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-brand-accent"
                    style={{ background: swatch.value }}>
                    {selected && <Check className={`h-4 w-4 ${swatch.value === "#f4f4f2" || swatch.value === "#f2c230" ? "text-black" : "text-white"}`} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label htmlFor={id("pack-label")} className={labelClass}><Tag className="w-4 h-4" />Pack label (optional)</Label>
            <Input id={id("pack-label")} maxLength={100} disabled={busy} value={container.packLabel || ""}
              placeholder={container.kind === "vial" ? "e.g. 10 mL vial" : "e.g. 2 mL ampoule"} className={fieldInputClass}
              onChange={event => update({ packLabel: event.target.value || undefined })} />
          </div>

          <div className="space-y-3">
            <span className={labelClass}>Label artwork</span>
            <p className="text-xs text-muted-foreground">
              Upload the flat, unrolled label. Its width wraps round the glass, so a label as wide as the
              circumference goes all the way round.
            </p>
            <ImageUpload
              value={container.label}
              folder="aster-medicines/products"
              disabled={busy}
              onUploadingChange={onUploadChange}
              onChange={async (url, file) => {
                if (!file) {
                  update({ label: url });
                  setSizeNote("");
                  return;
                }
                // Design software stores the print resolution in the file; the
                // server re-encodes uploads, so read it from the original.
                const size = readPrintSize(await file.arrayBuffer());
                update({ label: url, labelWidthMm: size?.widthMm, labelHeightMm: size?.heightMm });
                setSizeNote(size
                  ? `Read from the file: ${size.widthMm} × ${size.heightMm} mm at ${size.dpi} dpi.`
                  : "The file doesn't say its print size. Type it in below for an exact wrap.");
              }}
            />
          </div>

          <div className="space-y-3">
            <span className={labelClass}><ScanLine className="w-4 h-4" />Label printed size (optional)</span>
            <p className="text-xs text-muted-foreground">
              The real size of the printed label, so it wraps exactly as far round and as tall as on the
              glass. The glass is {circumference} mm round. Leave blank to fit the label to the body.
              {sizeNote && <span className="block mt-1 text-foreground">{sizeNote}</span>}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor={id("label-width")} className={labelClass}>Width (mm, round the glass)</Label>
                <Input id={id("label-width")} type="number" min="1" max="1000" step="any" disabled={busy}
                  placeholder={`e.g. ${Math.round(circumference * 0.9)}`} value={container.labelWidthMm ?? ""}
                  className={fieldInputClass} onChange={event => update({ labelWidthMm: optionalNumber(event.target.value) })} />
              </div>
              <div>
                <Label htmlFor={id("label-height")} className={labelClass}>Height (mm)</Label>
                <Input id={id("label-height")} type="number" min="1" max="400" step="any" disabled={busy}
                  placeholder="e.g. 20" value={container.labelHeightMm ?? ""}
                  className={fieldInputClass} onChange={event => update({ labelHeightMm: optionalNumber(event.target.value) })} />
              </div>
            </div>
          </div>

          {container.label && container.sizeMl > 0 && (
            <div className="overflow-hidden rounded-xl border border-border">
              <ProductContainerViewer container={container} name="Preview" />
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
