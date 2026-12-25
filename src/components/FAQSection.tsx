"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { faqStructuredData } from "@/data/structuredData";
import { useLanguage } from "@/context/LanguageContext";

const FAQSection = () => {
  const faqs = faqStructuredData.mainEntity.slice(0, 5);
  const { tx } = useLanguage();

  return (
    <section id="faq-section" className="bg-background py-20 sm:py-24">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-32 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.22em] text-brand-accent">
              07 // {tx("Enquiries & Standards")}
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-foreground leading-[1.08]">
              {tx("Common")}{" "}
              <span className="italic font-normal text-muted-foreground">
                {tx("Questions.")}
              </span>
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-md">
              {tx("Answers on minimum order quantities, third-party formulation timelines, and quality documentation.")}
            </p>
            <div className="pt-2">
              <Link
                href="/contact#contact-form"
                className="inline-flex items-center gap-2 text-sm font-semibold text-foreground border-b border-foreground/30 pb-1 hover:border-brand-accent hover:text-brand-accent transition-colors"
              >
                <span>{tx("Speak with our QA & Sales desk")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 border-t border-border">
            <Accordion type="single" collapsible defaultValue="faq-0">
              {faqs.map((faq, index) => (
                <AccordionItem
                  key={faq.name}
                  value={`faq-${index}`}
                  className="border-b border-border"
                >
                  <AccordionTrigger className="py-6 text-left font-display text-lg sm:text-xl font-bold text-foreground hover:no-underline hover:text-brand-accent data-[state=open]:text-brand-accent">
                    <span className="flex items-baseline gap-4 pr-4">
                      <span className="font-mono text-xs text-muted-foreground">
                        0{index + 1}
                      </span>
                      <span>{tx(faq.name)}</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pl-8 pr-4 pb-6 text-sm sm:text-base text-muted-foreground leading-relaxed">
                    {tx(faq.acceptedAnswer.text)}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
