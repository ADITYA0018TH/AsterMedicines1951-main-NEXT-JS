"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  Check,
  Copy,
  CreditCard,
  Download,
  ImagePlus,
  Link2,
  Loader2,
  QrCode,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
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
import {
  DEFAULT_QR_LOGO,
  downloadQrCode,
  generateQrCodeDataUrl,
} from "@/lib/qrCode";

const DEFAULT_VC_URL = "https://astermedicines.com/vc";

export default function QrCodeGeneratorCard() {
  const [link, setLink] = useState(DEFAULT_VC_URL);
  const [customImage, setCustomImage] = useState<string | File | null | undefined>(
    undefined
  );
  const [customImageName, setCustomImageName] = useState<string | null>(null);
  const [qrPreview, setQrPreview] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    const trimmed = link.trim();
    if (!trimmed) {
      setQrPreview("");
      return;
    }

    const timer = setTimeout(async () => {
      setIsGenerating(true);
      try {
        const dataUrl = await generateQrCodeDataUrl(trimmed, {
          centerImage: customImage,
          size: 768,
        });
        if (!cancelled) setQrPreview(dataUrl);
      } catch (err) {
        if (!cancelled) {
          console.error("QR generation failed:", err);
          setQrPreview("");
        }
      } finally {
        if (!cancelled) setIsGenerating(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [link, customImage]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      return;
    }
    setCustomImage(file);
    setCustomImageName(file.name);
  };

  const resetToCompanyLogo = () => {
    setCustomImage(undefined);
    setCustomImageName(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDownloadQr = async () => {
    if (!link.trim()) {
      toast.error("Enter a link before downloading the QR code.");
      return;
    }
    try {
      const slug = link
        .replace(/^https?:\/\//i, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48);
      await downloadQrCode(link, `${slug || "aster-medicines"}-qr.png`, {
        centerImage: customImage,
        size: 1024,
      });
      toast.success("Branded QR code downloaded");
    } catch (error) {
      console.error(error);
      toast.error("Could not generate QR code for this image or link.");
    }
  };

  const handleCopyLink = async () => {
    if (!link.trim()) return;
    try {
      await navigator.clipboard.writeText(link.trim());
      setCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy link");
    }
  };

  const usingDefaultLogo = customImage === undefined;

  return (
    <Card className="glass-card border border-border/50 mt-8 shadow-none">
      <CardHeader className="p-6 pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center shrink-0">
              <QrCode className="h-5 w-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-lg font-bold text-foreground">
                  Visiting Card & Branded QR Generator
                </CardTitle>
                <Badge variant="outline" className="text-xs bg-card text-muted-foreground">
                  {usingDefaultLogo ? "Aster Logo" : customImage === null ? "No Logo" : customImageName || "Custom Logo"}
                </Badge>
              </div>
              <CardDescription className="text-sm text-muted-foreground">
                Download the official visiting card or generate a scannable QR code for any link.
              </CardDescription>
            </div>
          </div>

          <Button asChild variant="outline" className="gap-2 shrink-0">
            <a href="/vc" download="Aster_Medicines_Anand_Rupesh_VC.pdf">
              <CreditCard className="h-4 w-4 text-primary" />
              Download Visiting Card
            </a>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-6 pt-0 space-y-5">
        <Separator className="bg-border/60" />

        <div className="grid gap-6 lg:grid-cols-[1fr_240px] items-start">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="qr-link-input" className="flex items-center gap-2 text-sm font-medium">
                  <Link2 className="h-4 w-4 text-primary" />
                  Target Link / URL
                </Label>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground"
                    onClick={() => setLink(DEFAULT_VC_URL)}
                  >
                    Visiting Card URL
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground"
                    onClick={() => setLink("https://astermedicines.com")}
                  >
                    Website
                  </Button>
                </div>
              </div>
              <div className="flex gap-2">
                <Input
                  id="qr-link-input"
                  type="url"
                  value={link}
                  onChange={event => setLink(event.target.value)}
                  placeholder="https://astermedicines.com/vc"
                  className="bg-secondary/60 border-border focus-visible:ring-primary"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Copy link"
                  onClick={handleCopyLink}
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2 text-sm font-medium">
                <ImagePlus className="h-4 w-4 text-primary" />
                Center Picture (optional)
              </Label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  aria-label="Upload custom center QR logo"
                  onChange={handleFileChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus className="h-4 w-4" />
                  Choose Picture
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="gap-2"
                  disabled={usingDefaultLogo}
                  onClick={resetToCompanyLogo}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Default Company Logo
                </Button>
                {customImage !== null && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => {
                      setCustomImage(null);
                      setCustomImageName(null);
                    }}
                  >
                    Remove Logo
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Uses high error correction (Level H) with the Aster Medicines logo centered by default.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="button" onClick={handleDownloadQr} disabled={!link.trim()} className="gap-2">
                <Download className="h-4 w-4" />
                Download QR Code PNG
              </Button>
              <Button asChild variant="outline" className="gap-2">
                <a href="/vc" target="_blank" rel="noopener noreferrer">
                  <CreditCard className="h-4 w-4" />
                  Open Visiting Card (/vc)
                </a>
              </Button>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-white p-3 min-h-[220px] shadow-sm">
            {isGenerating ? (
              <div className="flex flex-col items-center gap-2 text-slate-600">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="text-xs font-medium">Rendering QR...</span>
              </div>
            ) : qrPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrPreview}
                alt={`QR code for ${link}`}
                className="w-48 h-48 object-contain rounded"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-500 text-center px-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={DEFAULT_QR_LOGO} alt="Aster logo" className="h-8 object-contain opacity-70" />
                <span className="text-xs">Enter any link to preview QR</span>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
