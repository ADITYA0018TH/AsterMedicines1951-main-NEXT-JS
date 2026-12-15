"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Loader2, Mail, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { trackWebsiteEvent } from "@/lib/enquiryAnalytics";
import { submitContactForm } from "@/services/api";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

const serviceOptions = [
  msg("Third Party Manufacturing"),
  msg("PCD Pharma Franchise"),
  msg("Government Tender Supply"),
  msg("Export Inquiry"),
];

const ledgerRows = [
  { k: msg("Liquid Injections"), v: msg("OPC Glass Ampoules (1–5 mL)") },
  { k: msg("Dry Powder"), v: msg("Sterile Vials (Beta & Non-Beta)") },
  { k: msg("Manufacturing Unit"), v: msg("Plot E/4, Industrial Area, Hajipur") },
  { k: msg("Registered Office"), v: msg("Govind Mitra Road, Patna 800004") },
];

const DetailsSection = () => {
  const [loading, setLoading] = useState(false);
  const { tx } = useLanguage();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    mobile: "",
    service: "Third Party Manufacturing",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await submitContactForm({
        firstName: formData.name.trim(),
        email: formData.email.trim(),
        mobileNumber: formData.mobile.replace(/[^0-9]/g, ""),
        subject: formData.service,
        message: "Please call me about " + formData.service + ".",
      });
      trackWebsiteEvent("generate_lead", { enquiry_type: "enquiry" });
      toast.success(tx("Callback request received."));
      setFormData({
        name: "",
        email: "",
        mobile: "",
        service: "Third Party Manufacturing",
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : tx("Could not send callback request.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="contact-section"
      className="bg-secondary/35 dark:bg-neutral-950 py-20 sm:py-24 lg:py-28 border-b border-border"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
          {/* Left Architectural Ledger */}
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-mono uppercase tracking-[0.22em] text-brand-accent">
                06 // {tx("Procurement & Trade Desk")}
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-foreground leading-[1.08]">
                {tx("Ready to Scale?")}{" "}
                <span className="italic font-normal text-muted-foreground">
                  {tx("Let's Manufacture Together.")}
                </span>
              </h2>
              <p className="text-base text-muted-foreground leading-relaxed max-w-lg">
                {tx("Whether you are commissioning contract injection manufacturing or launching a regional distribution franchise, connect directly with our Patna & Hajipur team.")}
              </p>
            </div>

            {/* Crisp Key-Value Technical Spec Table */}
            <div className="divide-y divide-border border-y border-border">
              {ledgerRows.map(row => (
                <div
                  key={row.k}
                  className="flex flex-col sm:flex-row sm:items-center justify-between py-3.5 gap-1 text-sm"
                >
                  <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    {tx(row.k)}
                  </span>
                  <span className="font-semibold text-foreground">{tx(row.v)}</span>
                </div>
              ))}
            </div>

            {/* Direct Contact Links */}
            <div className="space-y-2.5 text-sm text-muted-foreground">
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-brand-accent shrink-0" />
                <a href="tel:+917909071165" className="font-medium text-foreground hover:text-brand-accent transition-colors">
                  +91 7909071165
                </a>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-brand-accent shrink-0 mt-0.5" />
                <span className="break-all">
                  accounts@astermedicines.com · hr@astermedicines.com · astermedicinespvtltd@gmail.com
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-brand-accent shrink-0 mt-0.5" />
                <span>{tx("Plot No E/4, Industrial Area, Hajipur, Bihar - 844101")}</span>
              </div>
            </div>
          </div>

          {/* Right Form Monolith */}
          <div className="lg:col-span-6">
            <div className="rounded-[2rem] border border-border bg-background p-7 sm:p-10 shadow-2xl shadow-black/5 dark:shadow-black/50">
              <div className="border-b border-border pb-6 mb-6">
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
                  {tx("Request a Quotation")}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {tx("Receive a direct callback from our Business Development Manager.")}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label
                    htmlFor="quote-service"
                    className="text-xs font-mono uppercase tracking-wider text-muted-foreground"
                  >
                    {tx("Enquiry Type")}
                  </Label>
                  <Select
                    value={formData.service}
                    onValueChange={service =>
                      setFormData(prev => ({ ...prev, service }))
                    }
                  >
                    <SelectTrigger
                      id="quote-service"
                      className="h-12 rounded-xl bg-secondary/50 border-border focus:ring-1 focus:ring-brand-accent focus:border-brand-accent"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {serviceOptions.map(option => (
                        <SelectItem key={option} value={option}>
                          {tx(option)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label
                      htmlFor="quote-name"
                      className="text-xs font-mono uppercase tracking-wider text-muted-foreground"
                    >
                      {tx("Your Name")}
                    </Label>
                    <Input
                      id="quote-name"
                      type="text"
                      name="name"
                      placeholder={tx("Full name or firm")}
                      required
                      value={formData.name}
                      onChange={handleChange}
                      className="h-12 rounded-xl bg-secondary/50 border-border focus-visible:border-brand-accent focus-visible:ring-1 focus-visible:ring-brand-accent focus-visible:ring-offset-0"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label
                      htmlFor="quote-mobile"
                      className="text-xs font-mono uppercase tracking-wider text-muted-foreground"
                    >
                      {tx("Mobile Number")}
                    </Label>
                    <Input
                      id="quote-mobile"
                      type="tel"
                      name="mobile"
                      placeholder="+91 98XXXXXXXX"
                      required
                      value={formData.mobile}
                      onChange={handleChange}
                      className="h-12 rounded-xl bg-secondary/50 border-border focus-visible:border-brand-accent focus-visible:ring-1 focus-visible:ring-brand-accent focus-visible:ring-offset-0"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="quote-email"
                    className="text-xs font-mono uppercase tracking-wider text-muted-foreground"
                  >
                    {tx("Work Email")}
                  </Label>
                  <Input
                    id="quote-email"
                    type="email"
                    name="email"
                    placeholder="name@company.com"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    className="h-12 rounded-xl bg-secondary/50 border-border focus-visible:border-brand-accent focus-visible:ring-1 focus-visible:ring-brand-accent focus-visible:ring-offset-0"
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={loading}
                  className="w-full h-12 rounded-full bg-brand-accent hover:bg-brand-accent/90 text-white font-semibold text-base shadow-lg shadow-orange-500/20"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {tx("Sending...")}
                    </>
                  ) : (
                    <>
                      {tx("Request Call Back")}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default DetailsSection;
