"use client";

import { useState } from "react";
import { ImageUpload } from "@/components/ui/ImageUpload";
import { Input } from "@/components/ui/input";
import { cartonFaces, type CartonFace, type ProductCarton } from "@/data/productCartons";

interface Props {
  carton: ProductCarton | null;
  onChange: (value: ProductCarton | null) => void;
  busy: boolean;
  onUploadChange: (busy: boolean) => void;
}

const dimensions = [
  ["lengthMm", "Length"], ["breadthMm", "Breadth"], ["heightMm", "Height"],
] as const;

export default function CartonEditor({ carton, onChange, busy, onUploadChange }: Props) {
  const [face, setFace] = useState<CartonFace>("front");
  return (
    <fieldset className="space-y-4 rounded-xl border border-border p-4" disabled={busy}>
      <legend className="px-1 text-sm font-semibold">360° carton</legend>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!carton} onChange={event => {
          setFace("front");
          onChange(event.target.checked ? { lengthMm: 0, breadthMm: 0, heightMm: 0, faces: { front: "" } } : null);
        }} />
        Show an interactive carton on the product page
      </label>
      {carton && <>
        <div className="grid gap-3 sm:grid-cols-3">
          {dimensions.map(([key, label]) => (
            <label key={key} className="space-y-1 text-sm">
              <span>{label} (mm)</span>
              <Input type="number" min="0.1" max="5000" step="any" required value={carton[key] || ""}
                onChange={event => onChange({ ...carton, [key]: Number(event.target.value) })} />
            </label>
          ))}
        </div>
        <label className="block space-y-1 text-sm">
          <span>Pack label (optional)</span>
          <Input maxLength={100} value={carton.packLabel || ""} placeholder="e.g. 10 × 2 mL ampoules"
            onChange={event => onChange({ ...carton, packLabel: event.target.value })} />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Panel artwork</span>
          <select value={face} className="block w-full rounded-md border bg-background p-2 capitalize"
            onChange={event => setFace(event.target.value as CartonFace)}>
            {cartonFaces.map(panel => <option key={panel} value={panel}>{panel}{panel === "front" ? " (required)" : ""}{carton.faces[panel] ? " ✓" : ""}</option>)}
          </select>
        </label>
        <p className="text-sm text-muted-foreground">Upload a flat image of the selected panel. Empty panels appear plain.</p>
        <ImageUpload key={face} value={carton.faces[face]} folder="aster-medicines/products" disabled={busy}
          onUploadingChange={onUploadChange} onChange={url => {
            const faces = { ...carton.faces };
            if (url || face === "front") faces[face] = url;
            else delete faces[face];
            onChange({ ...carton, faces });
          }} />
      </>}
    </fieldset>
  );
}
