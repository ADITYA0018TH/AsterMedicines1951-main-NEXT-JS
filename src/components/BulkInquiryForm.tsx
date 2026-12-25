import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { Product } from "@/types/product";
import {
  MorphingDialog,
  MorphingDialogTrigger,
  MorphingDialogContent,
  MorphingDialogTitle,
  MorphingDialogDescription,
  MorphingDialogClose,
  MorphingDialogContainer,
  useMorphingDialog
} from "@/components/ui/morphing-dialog";
import { CheckCircle, Mail, User, Phone, Building, MessageSquare, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { trackWebsiteEvent } from "@/lib/enquiryAnalytics";
import { submitContactForm } from "@/services/api";
import { z } from "zod";
import { useLanguage } from "@/context/LanguageContext";

interface BulkInquiryFormProps {
  selectedProducts: Product[];
  trigger: React.ReactNode;
  triggerClassName?: string;
  triggerStyle?: React.CSSProperties;
}

const configuredNumber = process.env.NEXT_PUBLIC_SALES_WHATSAPP_NUMBER || "";
const whatsappNumber = /^[1-9]\d{7,14}$/.test(configuredNumber) ? configuredNumber : "";

const inquirySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name must be less than 100 characters"),
  email: z.string().trim().email("Invalid email address").max(255, "Email must be less than 255 characters"),
  phone: z.string().trim().min(10, "Phone number must be at least 10 digits").max(15, "Phone number must be less than 15 digits").regex(/^\d+$/, "Phone number must contain only digits"),
  company: z.string().trim().max(200, "Company name must be less than 200 characters").optional(),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000, "Message must be less than 2000 characters"),
});

const BulkInquiryContentInner: React.FC<{ selectedProducts: Product[] }> = ({ selectedProducts }) => {
  const { setIsOpen } = useMorphingDialog();
  const { tx } = useLanguage();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    message: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    try {
      inquirySchema.parse(formData);

      setIsSubmitting(true);

      // Prepare the inquiry message
      const productList = selectedProducts.map((p) => `- ${p.name} (${p.category})`).join("\n");
      const fullMessage = `Products of Interest:\n${productList}\n\nMessage:\n${formData.message}`;

      if (whatsappNumber) {
        window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
          [formData.name, formData.company, formData.email, formData.phone, fullMessage].filter(Boolean).join("\n")
        )}`, "_blank", "noopener,noreferrer");
        trackWebsiteEvent("whatsapp_enquiry_click", { enquiry_type: "bulk", product_count: selectedProducts.length });
        return;
      }

      await submitContactForm({
        firstName: formData.name.trim(),
        email: formData.email.trim(),
        mobileNumber: formData.phone.trim(),
        subject: "Bulk product enquiry",
        productIds: selectedProducts.map(p => String(p.id)),
        message: [formData.company, fullMessage].filter(Boolean).join("\n"),
      });
      trackWebsiteEvent("generate_lead", { enquiry_type: "bulk", product_count: selectedProducts.length });
      toast.success(tx("Bulk enquiry received."));
      setIsOpen(false);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.issues.forEach((err) => {
          if (err.path[0]) {
            newErrors[err.path[0].toString()] = err.message;
          }
        });
        setErrors(newErrors);
        toast.error(tx("Please fix the errors in the form"));
      } else {
        toast.error(error instanceof Error ? error.message : tx("Could not send enquiry. Please try again."));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  return (
    <>
      <div className="relative"> {/* Content Wrapper */}
        <MorphingDialogClose />
        <MorphingDialogTitle className="text-2xl font-display font-bold text-brand-accent">
          {tx("Bulk Product Inquiry")}
        </MorphingDialogTitle>
        <MorphingDialogDescription className="text-muted-foreground mb-4">
          {tx("Request information or quotes for {count} selected products", { count: selectedProducts.length })}
        </MorphingDialogDescription>

        <div className="mb-6 p-4 bg-secondary/50 rounded-xl border border-border">
          <h4 className="font-semibold mb-3 text-foreground">{tx("Selected Products:")}</h4>
          <ul className="space-y-2">
            {selectedProducts.map((product) => (
              <li key={product.id} className="flex items-center text-sm text-foreground/90">
                <CheckCircle className="w-4 h-4 text-brand-accent mr-2" />
                <span>{product.name}</span>
              </li>
            ))}
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <Label htmlFor="name" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                <User className="w-4 h-4" />
                {tx("Full Name")} *
              </Label>
              <Input
                id="name"
                name="name"
                required
                value={formData.name}
                onChange={handleChange}
                placeholder={tx("Full name")}
                className={`w-full px-4 py-3 h-auto rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground ${errors.name ? "border-destructive" : ""}`}
              />
              {errors.name && (
                <p className="text-sm text-destructive mt-1">{tx(errors.name)}</p>
              )}
            </div>

            <div>
              <Label htmlFor="email" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                <Mail className="w-4 h-4" />
                {tx("Email Address")} *
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                value={formData.email}
                onChange={handleChange}
                placeholder="astermedicines@example.com"
                className={`w-full px-4 py-3 h-auto rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground ${errors.email ? "border-destructive" : ""}`}
              />
              {errors.email && (
                <p className="text-sm text-destructive mt-1">{tx(errors.email)}</p>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <Label htmlFor="phone" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                <Phone className="w-4 h-4" />
                {tx("Phone Number")} *
              </Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                required
                value={formData.phone}
                onChange={handleChange}
                placeholder="+91 **********"
                className={`w-full px-4 py-3 h-auto rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground ${errors.phone ? "border-destructive" : ""}`}
              />
              {errors.phone && (
                <p className="text-sm text-destructive mt-1">{tx(errors.phone)}</p>
              )}
            </div>

            <div>
              <Label htmlFor="company" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                <Building className="w-4 h-4" />
                {tx("Company Name (Optional)")}
              </Label>
              <Input
                id="company"
                name="company"
                value={formData.company}
                onChange={handleChange}
                placeholder={tx("Your Company name")}
                className={`w-full px-4 py-3 h-auto rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground ${errors.company ? "border-destructive" : ""}`}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="message" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
              <MessageSquare className="w-4 h-4" />
              {tx("Message / Requirements")} *
            </Label>
            <Textarea
              id="message"
              name="message"
              required
              value={formData.message}
              onChange={handleChange}
              placeholder={tx("Please provide details about your inquiry, required quantities, delivery location, etc.")}
              rows={5}
              className={`w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground resize-none ${errors.message ? "border-destructive" : ""}`}
            />
            {errors.message && (
              <p className="text-sm text-destructive mt-1">{tx(errors.message)}</p>
            )}
          </div>

          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsOpen(false)}
              className="px-6 py-6 h-auto border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            >
              {tx("Cancel")}
            </Button>
            <Button
              type="submit"
              className="flex-1 px-6 py-6 h-auto bg-brand-accent hover:bg-brand-accent/90 text-white font-medium rounded-lg shadow-lg hover:shadow-brand-accent/25 transition-all duration-300 group"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  {tx("Sending...")}
                </>
              ) : (
                <>
                  {whatsappNumber ? tx("Continue to WhatsApp") : tx("Send bulk enquiry")}
                  <Send className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
};

const BulkInquiryForm: React.FC<BulkInquiryFormProps> = ({
  selectedProducts,
  trigger,
  triggerClassName,
  triggerStyle
}) => {
  if (selectedProducts.length === 0 && !trigger) return null;

  return (
    <MorphingDialog transition={{ type: 'spring', bounce: 0.05, duration: 0.25 }}>
      <MorphingDialogTrigger className={triggerClassName} style={triggerStyle}>
        {trigger}
      </MorphingDialogTrigger>
      <MorphingDialogContainer>
        <MorphingDialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto overflow-x-hidden w-[95vw] sm:w-full rounded-2xl backdrop-blur-xl bg-background/95 border-brand-accent/20 shadow-2xl p-6 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-track]:my-4 [&::-webkit-scrollbar-thumb]:bg-orange-500 [&::-webkit-scrollbar-thumb]:rounded-full">
          <BulkInquiryContentInner selectedProducts={selectedProducts} />
        </MorphingDialogContent>
      </MorphingDialogContainer>
    </MorphingDialog>
  );
};

export default BulkInquiryForm;
