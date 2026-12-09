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
  Plus,
  QrCode,
  RotateCcw,
  Trash2,
  Users,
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
import {
  MorphingDialog,
  MorphingDialogClose,
  MorphingDialogContainer,
  MorphingDialogContent,
  MorphingDialogDescription,
  MorphingDialogTitle,
} from "@/components/ui/morphing-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  DEFAULT_QR_LOGO,
  downloadQrCode,
  generateQrCodeDataUrl,
} from "@/lib/qrCode";

interface StaffCardItem {
  slug: string;
  name: string;
  title: string;
  department?: string;
  phone: string;
  email: string;
  office?: string;
}

const DEFAULT_VC_URL = "https://astermedicines.com/vc";

function toStaffSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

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

  const [staffCards, setStaffCards] = useState<StaffCardItem[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [staffSaving, setStaffSaving] = useState(false);
  const [staffDialogOpen, setStaffDialogOpen] = useState(false);
  const [newStaff, setNewStaff] = useState<StaffCardItem>({
    slug: "",
    name: "",
    title: "",
    department: "",
    phone: "+91 ",
    email: "",
    office: "",
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.staffCards)) {
          setStaffCards(data.staffCards as StaffCardItem[]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setStaffLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persistStaffCards = async (nextCards: StaffCardItem[]) => {
    setStaffSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffCards: nextCards }),
      });
      if (!response.ok) {
        const err = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(err?.error || "Failed to save staff cards");
      }
      const updated = (await response.json()) as { staffCards?: StaffCardItem[] };
      setStaffCards(updated.staffCards || nextCards);
      toast.success("Team visiting cards saved");
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save team cards");
      return false;
    } finally {
      setStaffSaving(false);
    }
  };

  const handleAddStaffCard = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSlug = (newStaff.slug || toStaffSlug(newStaff.name)).toLowerCase();
    if (!resolvedSlug || !newStaff.name.trim() || !newStaff.title.trim() || !newStaff.phone.trim() || !newStaff.email.trim()) {
      toast.error("Please fill Name, Title, Phone, and Email.");
      return;
    }
    if (resolvedSlug === "rupesh-anand" || resolvedSlug === "md") {
      toast.error("This slug is reserved for the Managing Director card (/vc).");
      return;
    }
    const filtered = staffCards.filter((item) => item.slug !== resolvedSlug);
    const nextCards: StaffCardItem[] = [
      ...filtered,
      {
        slug: resolvedSlug,
        name: newStaff.name.trim(),
        title: newStaff.title.trim(),
        department: newStaff.department?.trim() || undefined,
        phone: newStaff.phone.trim(),
        email: newStaff.email.trim(),
        office: newStaff.office?.trim() || undefined,
      },
    ];
    const ok = await persistStaffCards(nextCards);
    if (ok) {
      setStaffDialogOpen(false);
      setLink(`https://astermedicines.com/vc/${resolvedSlug}`);
      setNewStaff({
        slug: "",
        name: "",
        title: "",
        department: "",
        phone: "+91 ",
        email: "",
        office: "",
      });
    }
  };

  const handleRemoveStaffCard = async (slugToRemove: string) => {
    if (!window.confirm(`Remove visiting card /vc/${slugToRemove}?`)) return;
    const nextCards = staffCards.filter((item) => item.slug !== slugToRemove);
    await persistStaffCards(nextCards);
  };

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

        <div className="grid gap-6 lg:grid-cols-[1fr_268px] items-start">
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

          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-white p-3 min-h-[252px] shadow-sm">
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
                className="w-56 h-56 object-contain rounded"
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

        <Separator className="my-6" />

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                Team Digital Visiting Cards (`/vc/&lt;slug&gt;`)
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Create branded `/vc/&lt;name&gt;` links &amp; QR codes for Sales Managers, BDMs, and QA leads alongside the MD card (`/vc`).
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setStaffDialogOpen(true)}
              className="gap-1.5 self-start sm:self-auto"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Staff Card
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-lg border border-border/70 bg-muted/20 p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground truncate">Rupesh Anand</span>
                  <Badge variant="secondary" className="text-[10px]">Default /vc</Badge>
                </div>
                <p className="text-xs text-muted-foreground truncate">Managing Director • +91 7909071165</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setLink(DEFAULT_VC_URL);
                    toast.success("Loaded MD card QR");
                  }}
                >
                  QR
                </Button>
                <Button asChild type="button" size="sm" variant="outline">
                  <a href="/vc" target="_blank" rel="noopener noreferrer">
                    PDF
                  </a>
                </Button>
              </div>
            </div>

            {staffLoading ? (
              <div className="rounded-lg border border-border/50 p-3 text-xs text-muted-foreground flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading team cards...
              </div>
            ) : (
              staffCards.map((staff) => (
                <div
                  key={staff.slug}
                  className="rounded-lg border border-border/70 bg-muted/20 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground truncate">{staff.name}</span>
                      <Badge variant="outline" className="text-[10px] font-mono">
                        /vc/{staff.slug}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {staff.title}
                      {staff.department ? ` (${staff.department})` : ""} • {staff.phone}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      title="Load into QR generator"
                      onClick={() => {
                        setLink(`https://astermedicines.com/vc/${staff.slug}`);
                        toast.success(`Loaded QR for ${staff.name}`);
                      }}
                    >
                      QR
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      title="Copy URL"
                      onClick={async () => {
                        await navigator.clipboard.writeText(`https://astermedicines.com/vc/${staff.slug}`);
                        toast.success("Copied staff card URL");
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button asChild type="button" size="sm" variant="outline">
                      <a href={`/vc/${staff.slug}`} target="_blank" rel="noopener noreferrer">
                        PDF
                      </a>
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={staffSaving}
                      onClick={() => handleRemoveStaffCard(staff.slug)}
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      title="Remove staff card"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </CardContent>

      <MorphingDialog
        open={staffDialogOpen}
        onOpenChange={setStaffDialogOpen}
        transition={{ type: "spring", bounce: 0.05, duration: 0.25 }}
      >
        <MorphingDialogContainer>
          <MorphingDialogContent className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-background/95 backdrop-blur-xl p-6 shadow-2xl space-y-4">
            <MorphingDialogClose className="top-4 right-4 text-muted-foreground hover:text-foreground" />
            <div className="space-y-1.5 pr-6">
              <MorphingDialogTitle className="text-lg font-semibold leading-none tracking-tight text-foreground">
                Add Team Visiting Card
              </MorphingDialogTitle>
              <MorphingDialogDescription className="text-sm text-muted-foreground">
                Generates a downloadable branded PDF visiting card at /vc/&lt;slug&gt; with an Aster QR code.
              </MorphingDialogDescription>
            </div>
          <form onSubmit={handleAddStaffCard} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="staff-name">Full Name *</Label>
                <Input
                  id="staff-name"
                  required
                  value={newStaff.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setNewStaff((prev) => ({
                      ...prev,
                      name,
                      slug: prev.slug ? prev.slug : toStaffSlug(name),
                    }));
                  }}
                  placeholder="Rajesh Verma"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="staff-slug">URL Slug (/vc/...)</Label>
                <Input
                  id="staff-slug"
                  value={newStaff.slug}
                  onChange={(e) =>
                    setNewStaff((prev) => ({
                      ...prev,
                      slug: toStaffSlug(e.target.value),
                    }))
                  }
                  placeholder="rajesh-verma"
                  className="mt-1 font-mono text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="staff-title">Role / Designation *</Label>
                <Input
                  id="staff-title"
                  required
                  value={newStaff.title}
                  onChange={(e) => setNewStaff((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Area Sales Manager"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="staff-dept">Department / Territory</Label>
                <Input
                  id="staff-dept"
                  value={newStaff.department}
                  onChange={(e) => setNewStaff((prev) => ({ ...prev, department: e.target.value }))}
                  placeholder="Critical Care / Bihar"
                  className="mt-1"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="staff-phone">Mobile Phone *</Label>
                <Input
                  id="staff-phone"
                  required
                  value={newStaff.phone}
                  onChange={(e) => setNewStaff((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="+91 98XXXXXXXX"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="staff-email">Email Address *</Label>
                <Input
                  id="staff-email"
                  type="email"
                  required
                  value={newStaff.email}
                  onChange={(e) => setNewStaff((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="sales@astermedicines.com"
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="staff-office">Office Location (Optional)</Label>
              <Input
                id="staff-office"
                value={newStaff.office}
                onChange={(e) => setNewStaff((prev) => ({ ...prev, office: e.target.value }))}
                placeholder="Defaults to Patna Govind Mitra Road office"
                className="mt-1"
              />
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
              <Button type="button" variant="outline" onClick={() => setStaffDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={staffSaving} className="button-primary">
                {staffSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Save &amp; Generate QR
              </Button>
            </div>
          </form>
          </MorphingDialogContent>
        </MorphingDialogContainer>
      </MorphingDialog>
    </Card>
  );
}
