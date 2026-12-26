"use client";

import Link from "next/link";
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
    <section id="faq-section" className="bg-background py-20 lg:py-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:sticky lg:top-32 lg:col-span-5">
            <h2 className="font-display text-3xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl">
              {tx("Questions buyers ask us")}
            </h2>
            <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
              {tx("Answers on minimum order quantities, third-party formulation timelines, and quality documentation.")}
            </p>
            <Link
              href="/contact#contact-form"
              className="mt-2 inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-brand-accent decoration-2 underline-offset-4 hover:text-brand-accent"
            >
              {tx("Speak with our QA & Sales desk")}
            </Link>
          </div>

          <div className="lg:col-span-7 border-t border-border">
            <Accordion type="single" collapsible defaultValue="faq-0">
              {faqs.map((faq, index) => (
                <AccordionItem
                  key={faq.name}
                  value={`faq-${index}`}
                  className="border-b border-border"
                >
                  <AccordionTrigger className="py-6 text-left text-lg sm:text-xl font-semibold text-foreground hover:no-underline hover:text-brand-accent data-[state=open]:text-brand-accent">
                    <span className="pr-4">{tx(faq.name)}</span>
                  </AccordionTrigger>
                  <AccordionContent className="max-w-[68ch] pr-4 pb-6 text-base text-muted-foreground leading-relaxed">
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
