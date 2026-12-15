"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ImagePlus,
  Loader2,
  SearchCheck,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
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
import { Textarea } from "@/components/ui/textarea";
import type { Product } from "@/types/product";
import { submitContactForm } from "@/services/api";
import { getProductPath } from "@/lib/productSlug";
import { factoryAddress } from "@/data/companyLocations";
import { useLanguage } from "@/context/LanguageContext";

interface IssueProductSummary {
  id: string;
  slug?: string;
  name: string;
  category: string;
  storageConditions?: string;
  shelfLife?: string;
}

const ISSUE_CATEGORIES = [
  "Packaging / Seal Defect",
  "Labeling / Print Discrepancy",
  "Suspected Counterfeit / Unverified Batch",
  "Adverse Event / Pharmacovigilance",
  "Temperature Excursion / Cold-Chain",
  "Transit Breakage / Shortage",
] as const;

export default function ProductIssuesContent({
  products,
}: {
  products: IssueProductSummary[];
}) {
  const { tx } = useLanguage();
  // Batch verification helper state
  const [verifyProductId, setVerifyProductId] = useState(products[0]?.id || "");
  const [verifyBatchNo, setVerifyBatchNo] = useState("");
  const [verifyExpiry, setVerifyExpiry] = useState(""); // YYYY-MM
  const [verificationChecked, setVerificationChecked] = useState(false);

  // Complaint / PV submission state
  const [issueCategory, setIssueCategory] = useState<string>(ISSUE_CATEGORIES[0]);
  const [reportProductId, setReportProductId] = useState(products[0]?.id || "other");
  const [batchNumber, setBatchNumber] = useState("");
  const [mfgDate, setMfgDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [facilityName, setFacilityName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [details, setDetails] = useState("");
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState(false);

  const selectedVerifyProduct = useMemo(
    () => products.find((p) => p.id === verifyProductId),
    [products, verifyProductId]
  );

  const batchValidation = useMemo(() => {
    const cleanBatch = verifyBatchNo.trim().toUpperCase();
    const validFormat = /^[A-Z0-9-]{4,24}$/.test(cleanBatch);
    let expiryState: "ok" | "expired" | "unset" = "unset";
    if (verifyExpiry) {
      const [yearStr, monthStr] = verifyExpiry.split("-");
      const expEnd = new Date(Number(yearStr), Number(monthStr), 0, 23, 59, 59);
      expiryState = expEnd.getTime() >= Date.now() ? "ok" : "expired";
    }
    return {
      cleanBatch,
      validFormat,
      expiryState,
    };
  }, [verifyBatchNo, verifyExpiry]);

  const handlePrefillReport = () => {
    if (verifyProductId) setReportProductId(verifyProductId);
    if (verifyBatchNo.trim()) setBatchNumber(verifyBatchNo.trim().toUpperCase());
    if (verifyExpiry) setExpiryDate(verifyExpiry);
    const el = document.getElementById("issue-report-form");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    if (uploadedPhotos.length + files.length > 4) {
      toast.error(tx("Maximum 4 evidence photos can be attached."));
      return;
    }

    setUploadingPhotos(true);
    try {
      const formData = new FormData();
      formData.append("folder", "aster-medicines/uploads");
      files.forEach((f) => formData.append("images", f));

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) throw new Error("Upload failed");
      const data = (await res.json()) as { urls?: string[] };
      const urls = data.urls || [];
      setUploadedPhotos((prev) => [...prev, ...urls]);
      toast.success(tx("Attached {count} evidence photo(s)", { count: urls.length }));
    } catch {
      toast.error(tx("Could not upload image. Please check file size (<5 MB PNG/JPG/WebP)."));
    } finally {
      setUploadingPhotos(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!batchNumber.trim()) {
      toast.error(tx("Please enter the printed Batch / Lot number."));
      return;
    }

    const matchedProduct = products.find((p) => p.id === reportProductId);
    const productLabel = matchedProduct ? matchedProduct.name : "Other / Unlisted Aster SKU";

    const formattedMessage = [
      `Issue Category: ${issueCategory}`,
      `Product: ${productLabel}`,
      `Batch / Lot Number: ${batchNumber.trim().toUpperCase()}`,
      `Mfg Date: ${mfgDate || "Not specified"} | Expiry Date: ${expiryDate || "Not specified"}`,
      `Reporting Organization / Hospital: ${facilityName.trim() || "Individual / Not provided"}`,
      "",
      "Observed Issue Details:",
      details.trim(),
      ...(uploadedPhotos.length
        ? ["", "Attached Evidence Photos:", ...uploadedPhotos.map((u, idx) => `${idx + 1}. ${u}`)]
        : []),
    ].join("\n");

    setSubmitting(true);
    try {
      await submitContactForm({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        mobileNumber: mobileNumber.trim(),
        subject: `[Batch / QA Report] ${issueCategory} - ${productLabel} (${batchNumber.trim().toUpperCase()})`,
        message: formattedMessage,
        entryPage: "/product-issues",
        productIds:
          matchedProduct && /^[0-9a-f]{24}$/i.test(matchedProduct.id)
            ? [matchedProduct.id]
            : undefined,
      });

      setSubmittedTicket(true);
      toast.success(tx("Pharmacovigilance & Batch Report submitted to Aster QA Team"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("Failed to submit report"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Navbar />

      <main id="main-content" className="flex-grow pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="container mx-auto max-w-5xl space-y-10">
          {/* Header */}
          <div className="space-y-4">
            <Badge variant="outline" className="border-brand-accent/40 text-brand-accent">
              {tx("Quality Assurance & Pharmacovigilance")}
            </Badge>
            <h1 className="text-3xl sm:text-5xl font-display font-bold tracking-tight">
              {tx("Batch Verification & Product Issue Reporting")}
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground max-w-3xl">
              {tx("Verify packaging details against our official formulary or report a damaged seal, storage concern, suspected counterfeit pack, or adverse reaction directly to Aster Medicines QA (Hajipur / Patna).")}
            </p>
          </div>

          {/* 1. Batch & Formulation Check Card */}
          <Card className="border-border/60 bg-card/80 backdrop-blur-sm shadow-md">
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <SearchCheck className="h-5 w-5 text-brand-accent" />
                <CardTitle className="text-xl">{tx("Verify Formulation & Batch Markings")}</CardTitle>
              </div>
              <CardDescription>
                {tx("Cross-check product identity, official Hajipur manufacturer stamp, shelf life, and expiry status before dispensing.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="verify-product">{tx("Select Aster Formulation")}</Label>
                  <Select
                    value={verifyProductId}
                    onValueChange={(value) => {
                      setVerifyProductId(value);
                      setVerificationChecked(false);
                    }}
                  >
                    <SelectTrigger id="verify-product" className="mt-1.5">
                      <SelectValue placeholder={tx("Choose product…")} />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="verify-batch">{tx("Printed Batch / Lot Number")}</Label>
                  <Input
                    id="verify-batch"
                    value={verifyBatchNo}
                    onChange={(e) => {
                      setVerifyBatchNo(e.target.value);
                      setVerificationChecked(false);
                    }}
                    placeholder={tx("e.g. AS2604B")}
                    className="mt-1.5 uppercase font-mono"
                  />
                </div>

                <div>
                  <Label htmlFor="verify-exp">{tx("Printed Expiry Month")}</Label>
                  <Input
                    id="verify-exp"
                    type="month"
                    value={verifyExpiry}
                    onChange={(e) => {
                      setVerifyExpiry(e.target.value);
                      setVerificationChecked(false);
                    }}
                    className="mt-1.5"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  onClick={() => setVerificationChecked(true)}
                  className="button-primary gap-2"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  {tx("Run Packaging & Expiry Check")}
                </Button>
                <Button type="button" variant="outline" onClick={handlePrefillReport}>
                  {tx("Report an Issue With This Batch")}
                </Button>
              </div>

              {verificationChecked && selectedVerifyProduct && (
                <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-foreground">
                      <ShieldCheck className="h-4.5 w-4.5 text-emerald-500" />
                      {tx("Active Catalogued SKU: {name}", { name: selectedVerifyProduct.name })}
                    </div>
                    <Link
                      href={getProductPath(selectedVerifyProduct as unknown as Product)}
                      className="text-xs text-brand-accent underline font-medium"
                    >
                      {tx("Inspect 3D Carton & Official Specs")}
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-muted-foreground">
                    <div className="rounded-lg bg-background/70 p-3 border border-border/50">
                      <p className="font-semibold text-foreground mb-1">{tx("Mandatory Manufacturer Stamp")}</p>
                      <p>{tx("Mfg. by: Aster Medicines Pvt. Ltd., {address}", { address: factoryAddress })}</p>
                    </div>
                    <div className="rounded-lg bg-background/70 p-3 border border-border/50">
                      <p className="font-semibold text-foreground mb-1">{tx("Official Storage & Shelf Life")}</p>
                      <p>
                        {selectedVerifyProduct.storageConditions || tx("Store protected from light below 25-30°C.")}
                        {selectedVerifyProduct.shelfLife ? " | " + tx("Shelf life: {value}", { value: selectedVerifyProduct.shelfLife }) : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                    {batchValidation.cleanBatch ? (
                      batchValidation.validFormat ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {tx("Batch token `{batch}` passes alphanumeric format check. For CoA certificate lookup, email info@astermedicines.com or submit below.", { batch: batchValidation.cleanBatch })}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {tx("Unusual batch code format detected — verify stamped Lot No. or submit a QA photo check below.")}
                        </span>
                      )
                    ) : null}

                    {batchValidation.expiryState === "expired" && (
                      <span className="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 font-semibold">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {tx("Warning: Entered expiry month ({month}) is past due — do not dispense!", { month: verifyExpiry })}
                      </span>
                    )}
                    {batchValidation.expiryState === "ok" && (
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {tx("Expiry month ({month}) is currently within validity window.", { month: verifyExpiry })}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 2. Pharmacovigilance & Issue Submission Form */}
          <Card id="issue-report-form" className="border-border/60 bg-card/80 backdrop-blur-sm shadow-md">
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="h-5 w-5 text-orange-500" />
                <CardTitle className="text-xl">{tx("Submit Pharmacovigilance or Quality Issue")}</CardTitle>
              </div>
              <CardDescription>
                {tx("Reports go directly to Aster Quality Assurance & Regulatory Affairs (`/admin/messages` QA queue).")}
              </CardDescription>
            </CardHeader>

            <CardContent>
              {submittedTicket ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center space-y-3">
                  <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                  <h2 className="text-xl font-semibold">{tx("QA & Batch Report Recorded")}</h2>
                  <p className="text-sm text-muted-foreground max-w-lg mx-auto">
                    {tx("Thank you. Our Quality Assurance team in Hajipur / Patna has received batch {batch} and will follow up at {email}.", { batch: batchNumber.toUpperCase(), email })}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSubmittedTicket(false);
                      setDetails("");
                      setUploadedPhotos([]);
                    }}
                  >
                    {tx("Submit Another Report")}
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="issue-category">{tx("Issue Category")} *</Label>
                      <Select value={issueCategory} onValueChange={setIssueCategory}>
                        <SelectTrigger id="issue-category" className="mt-1.5">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ISSUE_CATEGORIES.map((cat) => (
                            <SelectItem key={cat} value={cat}>
                              {tx(cat)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="report-product">{tx("Product Name")} *</Label>
                      <Select value={reportProductId} onValueChange={setReportProductId}>
                        <SelectTrigger id="report-product" className="mt-1.5">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                              {item.name}
                            </SelectItem>
                          ))}
                          <SelectItem value="other">{tx("Other / Unlisted Product")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="batch-no">{tx("Batch / Lot Number")} *</Label>
                      <Input
                        id="batch-no"
                        required
                        value={batchNumber}
                        onChange={(e) => setBatchNumber(e.target.value)}
                        placeholder={tx("Printed on carton / ampoule label")}
                        className="mt-1.5 uppercase font-mono"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="mfg-date">{tx("Mfg Date")}</Label>
                        <Input
                          id="mfg-date"
                          type="month"
                          value={mfgDate}
                          onChange={(e) => setMfgDate(e.target.value)}
                          className="mt-1.5"
                        />
                      </div>
                      <div>
                        <Label htmlFor="exp-date">{tx("Expiry Date")}</Label>
                        <Input
                          id="exp-date"
                          type="month"
                          value={expiryDate}
                          onChange={(e) => setExpiryDate(e.target.value)}
                          className="mt-1.5"
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="first-name">{tx("Reporter First Name")} *</Label>
                      <Input
                        id="first-name"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder={tx("Dr. / Pharmacist Name")}
                        className="mt-1.5"
                      />
                    </div>

                    <div>
                      <Label htmlFor="last-name">{tx("Reporter Last Name")} *</Label>
                      <Input
                        id="last-name"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder={tx("Last Name")}
                        className="mt-1.5"
                      />
                    </div>

                    <div>
                      <Label htmlFor="rep-email">{tx("Email Address")} *</Label>
                      <Input
                        id="rep-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="pharmacy@hospital.org"
                        className="mt-1.5"
                      />
                    </div>

                    <div>
                      <Label htmlFor="rep-phone">{tx("Mobile Phone")} *</Label>
                      <Input
                        id="rep-phone"
                        required
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                        className="mt-1.5"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Label htmlFor="facility-name">{tx("Hospital / Pharmacy / Distributor Name")}</Label>
                      <Input
                        id="facility-name"
                        value={facilityName}
                        onChange={(e) => setFacilityName(e.target.value)}
                        placeholder={tx("Optional institution or stockist name & city")}
                        className="mt-1.5"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="issue-details">{tx("Detailed Issue / Storage / AE Observation")} *</Label>
                    <Textarea
                      id="issue-details"
                      required
                      rows={4}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder={tx("Describe the carton damage, seal anomaly, batch print issue, or clinical observation…")}
                      className="mt-1.5"
                    />
                  </div>

                  {/* Optional Evidence Photo Upload */}
                  <div className="space-y-2">
                    <Label>{tx("Pack / Batch Photos (Optional, up to 4 images)")}</Label>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3.5 py-2 text-xs font-medium cursor-pointer hover:bg-muted transition-colors">
                        {uploadingPhotos ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ImagePlus className="h-4 w-4 text-brand-accent" />
                        )}
                        {uploadingPhotos ? tx("Uploading photos…") : tx("Attach Pack / Batch Photo")}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          onChange={handlePhotoUpload}
                          disabled={uploadingPhotos}
                          className="sr-only"
                        />
                      </label>
                      {uploadedPhotos.map((url, idx) => (
                        <div
                          key={url}
                          className="relative h-14 w-14 rounded-lg overflow-hidden border border-border bg-muted"
                        >
                          <Image
                            src={url}
                            alt={`Evidence photo ${idx + 1}`}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setUploadedPhotos((prev) => prev.filter((item) => item !== url))
                            }
                            aria-label={tx("Remove photo")}
                            className="absolute top-0.5 right-0.5 rounded-full bg-black/70 text-white p-0.5"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Button
                      type="submit"
                      disabled={submitting || uploadingPhotos}
                      className="button-primary gap-2 px-6"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      {submitting ? tx("Submitting Report…") : tx("Submit to QA & Pharmacovigilance")}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
}
