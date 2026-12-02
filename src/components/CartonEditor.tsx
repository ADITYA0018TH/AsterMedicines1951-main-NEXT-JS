"use client";

import { useState } from "react";
import { Box, CheckCircle2, Layers, Ruler, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { cartonFaces, type CartonFace, type ProductCarton } from "@/data/productCartons";

interface Props {
  carton: ProductCarton | null;
  onChange: (value: ProductCarton | null) => void;
  busy: boolean;
  onUploadChange: (busy: boolean) => void;
}

const dimensions = [
  ["lengthMm", "Length", "160"],
  ["breadthMm", "Breadth", "82"],
  ["heightMm", "Height", "10"],
] as const;

const fieldInputClass =
  "w-full px-4 py-3 h-auto rounded-lg bg-secondary border-border text-foreground focus-visible:border-brand-accent focus-visible:ring-1 focus-visible:ring-brand-accent focus-visible:ring-offset-0 placeholder:text-muted-foreground";

export default function CartonEditor({ carton, onChange, busy, onUploadChange }: Props) {
  const [face, setFace] = useState<CartonFace>("front");
  const uploadedCount = carton
    ? cartonFaces.filter(panel => Boolean(carton.faces[panel])).length
    : 0;

  return (
    <Card className="bg-secondary/50 border-border rounded-xl shadow-none">
      <CardHeader className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent/10 border border-brand-accent/20 text-brand-accent">
              <Box className="h-4 w-4" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-sm font-semibold text-foreground leading-none">
                  360° Carton
                </CardTitle>
                {carton && (
                  <Badge variant="secondary" className="text-[11px] font-medium px-2 py-0">
                    {uploadedCount}/{cartonFaces.length} panels
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Show an interactive carton on the product page
              </CardDescription>
            </div>
          </div>

          <Switch
            id="carton-enabled"
            aria-label="Show an interactive carton on the product page"
            checked={!!carton}
            disabled={busy}
            onCheckedChange={checked => {
              setFace("front");
              onChange(
                checked
                  ? { lengthMm: 0, breadthMm: 0, heightMm: 0, faces: { front: "" } }
                  : null
              );
            }}
          />
        </div>
      </CardHeader>

      {carton && (
        <CardContent className="p-4 sm:p-5 pt-0 sm:pt-0 space-y-5">
          <Separator className="bg-border" />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {dimensions.map(([key, label, placeholder]) => (
              <div key={key}>
                <Label
                  htmlFor={`carton-${key}`}
                  className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground"
                >
                  <Ruler className="w-4 h-4" />
                  {label} (mm)
                </Label>
                <Input
                  id={`carton-${key}`}
                  type="number"
                  min="0.1"
                  max="5000"
                  step="any"
                  required
                  disabled={busy}
                  placeholder={placeholder}
                  value={carton[key] || ""}
                  className={fieldInputClass}
                  onChange={event =>
                    onChange({ ...carton, [key]: Number(event.target.value) })
                  }
                />
              </div>
            ))}
          </div>

          <div>
            <Label
              htmlFor="carton-pack-label"
              className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground"
            >
              <Tag className="w-4 h-4" />
              Pack label (optional)
            </Label>
            <Input
              id="carton-pack-label"
              maxLength={100}
              disabled={busy}
              value={carton.packLabel || ""}
              placeholder="e.g. 10 × 2 mL ampoules"
              className={fieldInputClass}
              onChange={event => onChange({ ...carton, packLabel: event.target.value })}
            />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label
                htmlFor="carton-panel-select"
                className="flex items-center gap-2 text-sm font-medium text-muted-foreground"
              >
                <Layers className="w-4 h-4" />
                Panel artwork
              </Label>
              <span className="text-xs text-muted-foreground">
                Empty panels appear plain on the 3D carton
              </span>
            </div>

            <Select
              value={face}
              disabled={busy}
              onValueChange={value => setFace(value as CartonFace)}
            >
              <SelectTrigger
                id="carton-panel-select"
                className="w-full h-11 rounded-lg bg-secondary border-border text-foreground focus:ring-1 focus:ring-brand-accent focus:border-brand-accent focus:ring-offset-0"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {cartonFaces.map(panel => (
                  <SelectItem key={panel} value={panel} className="group">
                    <span className="inline-flex items-center gap-2 capitalize">
                      <span>{panel}</span>
                      {panel === "front" && (
                        <Badge
                          variant="outline"
                          className="text-[10px] leading-tight px-1.5 py-0 border-brand-accent/40 text-brand-accent font-medium transition-colors group-focus:border-white/60 group-focus:bg-white/20 group-focus:text-white group-data-[highlighted]:border-white/60 group-data-[highlighted]:bg-white/20 group-data-[highlighted]:text-white"
                        >
                          Required
                        </Badge>
                      )}
                      {carton.faces[panel] && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 transition-colors group-focus:text-white group-data-[highlighted]:text-white" />
                      )}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <p className="text-xs text-muted-foreground">
              Upload a flat image for the <span className="capitalize font-medium text-foreground">{face}</span> panel.
            </p>

            <ImageUpload
              key={face}
              value={carton.faces[face]}
              folder="aster-medicines/products"
              disabled={busy}
              onUploadingChange={onUploadChange}
              onChange={url => {
                const faces = { ...carton.faces };
                if (url || face === "front") faces[face] = url;
                else delete faces[face];
                onChange({ ...carton, faces });
              }}
            />
          </div>
        </CardContent>
      )}
    </Card>
  );
}
