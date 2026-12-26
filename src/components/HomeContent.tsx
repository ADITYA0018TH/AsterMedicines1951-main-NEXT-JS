"use client";

import React, { Suspense, useEffect } from "react";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import PharmaceuticalSection from "@/components/PharmaceuticalSection";
import SpecsSection from "@/components/SpecsSection";
import ImageShowcaseSection from "@/components/ImageShowcaseSection";
import Features from "@/components/Features";
import VideoShowcase from "@/components/VideoShowcase";
import DetailsSection from "@/components/DetailsSection";
import FAQSection from "@/components/FAQSection";
import AmpouleProgress from "@/components/home/AmpouleProgress";
import Conveyor from "@/components/home/Conveyor";
import NameWall from "@/components/home/NameWall";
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
        {/* Each boundary wakes up as its own task, so a phone can answer taps between sections. */}
        <Suspense><NameWall items={shelf.range} /></Suspense>
        <Suspense><SpecsSection items={shelf.range} productCount={productCount} /></Suspense>
        <Suspense><ImageShowcaseSection images={homepageImages} /></Suspense>
        <Suspense><PharmaceuticalSection images={homepageImages} /></Suspense>
        <Suspense><Features /></Suspense>
        <Suspense><VideoShowcase /></Suspense>
        <Suspense><FAQSection /></Suspense>
        <Suspense><Conveyor items={shelf.range} /></Suspense>
        <Suspense><DetailsSection /></Suspense>
      </main>

      <AmpouleProgress />
      <Footer />
    </div>
  );
};

export default HomeContent;
