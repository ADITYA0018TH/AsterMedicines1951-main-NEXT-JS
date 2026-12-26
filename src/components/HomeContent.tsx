"use client";

import React, { useEffect } from "react";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import PharmaceuticalSection from "@/components/PharmaceuticalSection";
import SpecsSection from "@/components/SpecsSection";
import ImageShowcaseSection from "@/components/ImageShowcaseSection";
import Features from "@/components/Features";
import VideoShowcase from "@/components/VideoShowcase";
import DetailsSection from "@/components/DetailsSection";
import FAQSection from "@/components/FAQSection";
import Footer from "@/components/Footer";
import type { ShelfItem } from "@/lib/homeShelf";
import type { HomepageImages } from "@/data/homepageImages";

interface HomeContentProps {
  /** Cartons for the hero line-up and for the browsable range (see lib/homeShelf). */
  shelf: { hero: ShelfItem[]; range: ShelfItem[] };
  productCount: number;
  homepageImages?: HomepageImages;
}

const HomeContent = ({ shelf, productCount, homepageImages }: HomeContentProps) => {
  useEffect(() => {
    const anchors = Array.from(document.querySelectorAll('a[href^="#"]'));
    const handler = (e: Event) => {
      const anchor = e.currentTarget as HTMLAnchorElement;
      const targetId = anchor.getAttribute("href")?.substring(1);
      if (!targetId) return;
      const targetElement = document.getElementById(targetId);
      if (!targetElement) return;
      e.preventDefault();
      const offset = window.innerWidth < 768 ? 100 : 88;
      window.scrollTo({
        top: targetElement.offsetTop - offset,
        behavior: "smooth",
      });
    };

    anchors.forEach(anchor => anchor.addEventListener("click", handler));
    return () => {
      anchors.forEach(anchor => anchor.removeEventListener("click", handler));
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground selection:bg-brand-accent/20">
      <Navbar />

      <main id="main-content" className="flex-grow">
        <Hero shelf={shelf.hero} productCount={productCount} />
        <SpecsSection items={shelf.range} productCount={productCount} />
        <ImageShowcaseSection images={homepageImages} />
        <PharmaceuticalSection images={homepageImages} />
        <Features />
        <VideoShowcase />
        <FAQSection />
        <DetailsSection />
      </main>

      <Footer />
    </div>
  );
};

export default HomeContent;
