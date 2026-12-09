"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, CheckCircle2, Clock, Package, ShieldCheck } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type DosageFormKey = "dry-powder" | "liquid-ampoule" | "syrup-oil";

interface DosageConfig {
  label: string;
  packOptions: string[];
  minMoqUnits: number;
  baseLeadDays: [number, number];
}

const DOSAGE_CONFIGS: Record<DosageFormKey, DosageConfig> = {
  "dry-powder": {
    label: "Dry Powder Injection (Vial)",
    packOptions: [
      "500 mg / 1 g Vial + Tray",
      "1.5 g Combi-Pack + SWFI",
      "4.5 g Hospital Critical Care Pack",
      "Custom Vial Strength / Carton",
    ],
    minMoqUnits: 5000,
    baseLeadDays: [30, 40],
  },
  "liquid-ampoule": {
    label: "Liquid Injection (Glass Ampoule)",
    packOptions: [
      "2 mL x 10 Ampoules Dispo-Tray",
      "3 mL / 5 mL x 5 Ampoules Tray",
      "10 mL Institutional Pack",
      "Multi-dose Sterile Vial",
    ],
    minMoqUnits: 10000,
    baseLeadDays: [25, 35],
  },
  "syrup-oil": {
    label: "Oral Liquid / Syrup / Baby Oil",
    packOptions: [
      "60 mL Bottle + Measuring Cap",
      "100 mL PET / Amber Glass Bottle",
      "170 mL / 200 mL Outer Mono-Carton",
      "340 mL Family Economy Pack",
    ],
    minMoqUnits: 3000,
    baseLeadDays: [20, 30],
  },
};

const QUANTITY_TIERS = [
  { id: "pilot", label: "Pilot Launch (5,000 - 10,000 units)", units: 5000, leadDelta: 0 },
  { id: "commercial", label: "Commercial Batch (15,000 - 25,000 units)", units: 15000, leadDelta: 3 },
  { id: "tender", label: "Institutional Tender (50,000+ units)", units: 50000, leadDelta: 7 },
] as const;

export default function ManufacturingEstimator({
  defaultForm = "dry-powder",
}: {
  defaultForm?: DosageFormKey;
}) {
  const [dosageForm, setDosageForm] = useState<DosageFormKey>(defaultForm);
  const [packSize, setPackSize] = useState(DOSAGE_CONFIGS[defaultForm].packOptions[0]);
  const [tierId, setTierId] = useState<(typeof QUANTITY_TIERS)[number]["id"]>("commercial");
  const [artworkMode, setArtworkMode] = useState<"client-ready" | "need-design">("client-ready");
  const [moleculeName, setMoleculeName] = useState("");
  const [deliveryRegion, setDeliveryRegion] = useState<"eastern-india" | "pan-india">("eastern-india");

  const config = DOSAGE_CONFIGS[dosageForm];
  const tier = QUANTITY_TIERS.find((t) => t.id === tierId) || QUANTITY_TIERS[1];

  const estimate = useMemo(() => {
    const moq = Math.max(config.minMoqUnits, tier.units);
    const artworkDays = artworkMode === "need-design" ? 7 : 0;
    const minDays = config.baseLeadDays[0] + tier.leadDelta + artworkDays;
    const maxDays = config.baseLeadDays[1] + tier.leadDelta + artworkDays;

    return {
      moq,
      leadRange: `${minDays}-${maxDays} working days`,
      batchReadiness:
        dosageForm === "dry-powder"
          ? "Grade-A aseptic dry-powder filling + CoA & stability support"
          : dosageForm === "liquid-ampoule"
          ? "Automated ampoule washing, sealing & optical inspection"
          : "Batch compounding, bottle filling & Tamper-evident induction seal",
    };
  }, [config, tier, artworkMode, dosageForm]);

  const contactHref = useMemo(() => {
    const subject = `Third-Party Quote Estimate - ${config.label}${
      moleculeName.trim() ? ` (${moleculeName.trim()})` : ""
    }`;
    const messageLines = [
      "Contract Manufacturing Estimate Summary:",
      `- Dosage Form: ${config.label}`,
      `- Formulation / Molecule: ${moleculeName.trim() || "To be confirmed"}`,
      `- Pack Presentation: ${packSize}`,
      `- Quantity Tier: ${tier.label} (MOQ ~ ${estimate.moq.toLocaleString("en-IN")} units)`,
      `- Branding / Artwork: ${
        artworkMode === "client-ready"
          ? "Ready print artwork supplied by our team"
          : "Requesting Aster carton & label design assistance"
      }`,
      `- Delivery Region: ${
        deliveryRegion === "eastern-india" ? "Bihar & Eastern India" : "Pan-India / Institutional"
      }`,
      `- Estimated Lead Time Target: ${estimate.leadRange}`,
    ];
    return {
      pathname: "/contact",
      query: {
        manufacturing: "third-party-injections",
        subject,
        message: messageLines.join("\n"),
      },
      hash: "contact-form",
    };
  }, [config.label, moleculeName, packSize, tier.label, estimate.moq, estimate.leadRange, artworkMode, deliveryRegion]);

  return (
    <Card className="border-border/60 bg-card/80 backdrop-blur-sm shadow-lg">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-brand-accent/15 text-brand-accent flex items-center justify-center">
              <Calculator className="h-4.5 w-4.5" />
            </div>
            <div>
              <CardTitle className="text-xl font-bold">
                Third-Party Manufacturing Quote Estimator
              </CardTitle>
              <CardDescription>
                Configure dosage form, pack size, and batch volume for instant MOQ &amp; lead-time planning at our Hajipur plant.
              </CardDescription>
            </div>
          </div>
          <Badge variant="outline" className="font-mono text-[11px]">
            WHO-GMP Aligned Facility
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="est-dosage">Dosage Form</Label>
            <Select
              value={dosageForm}
              onValueChange={(value) => {
                const next = value as DosageFormKey;
                setDosageForm(next);
                setPackSize(DOSAGE_CONFIGS[next].packOptions[0]);
              }}
            >
              <SelectTrigger id="est-dosage" className="mt-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DOSAGE_CONFIGS).map(([key, cfg]) => (
                  <SelectItem key={key} value={key}>
                    {cfg.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="est-molecule">Molecule / Brand Name (Optional)</Label>
            <Input
              id="est-molecule"
              value={moleculeName}
              onChange={(e) => setMoleculeName(e.target.value)}
              placeholder="e.g. Meropenem 1g or Ceftriaxone + Sulbactam"
              className="mt-1.5"
            />
          </div>

          <div>
            <Label htmlFor="est-pack">Pack Presentation</Label>
            <Select value={packSize} onValueChange={setPackSize}>
              <SelectTrigger id="est-pack" className="mt-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {config.packOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="est-tier">Batch Volume Tier</Label>
            <Select
              value={tierId}
              onValueChange={(value) => setTierId(value as (typeof QUANTITY_TIERS)[number]["id"])}
            >
              <SelectTrigger id="est-tier" className="mt-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {QUANTITY_TIERS.map((q) => (
                  <SelectItem key={q.id} value={q.id}>
                    {q.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="est-artwork">Carton &amp; Label Artwork</Label>
            <Select
              value={artworkMode}
              onValueChange={(value) => setArtworkMode(value as "client-ready" | "need-design")}
            >
              <SelectTrigger id="est-artwork" className="mt-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="client-ready">Client CDR / PDF Artwork Ready</SelectItem>
                <SelectItem value="need-design">Need Aster Design &amp; Regulatory Layout</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="est-region">Dispatch Destination</Label>
            <Select
              value={deliveryRegion}
              onValueChange={(value) => setDeliveryRegion(value as "eastern-india" | "pan-india")}
            >
              <SelectTrigger id="est-region" className="mt-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="eastern-india">Bihar / Jharkhand / Eastern India</SelectItem>
                <SelectItem value="pan-india">Pan-India Institutional Logistics</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-border bg-muted/30 p-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Package className="h-3.5 w-3.5 text-brand-accent" />
              Indicative MOQ
            </div>
            <p className="text-lg font-bold text-foreground">
              {estimate.moq.toLocaleString("en-IN")} units
            </p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-brand-accent" />
              Production Lead Time
            </div>
            <p className="text-lg font-bold text-foreground">{estimate.leadRange}</p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Quality Dossier
            </div>
            <p className="text-xs font-medium text-foreground leading-snug">
              {estimate.batchReadiness}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            Final unit rate depends on API market cost and custom packaging foils.
          </p>
          <Button asChild className="button-primary gap-2 shrink-0">
            <Link href={contactHref}>
              Pre-Fill Commercial Quotation Request
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
