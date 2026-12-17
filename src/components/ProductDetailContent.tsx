"use client";

import { procurementSummary, oilPackSize, packHeading, productHeading, productFamily, productPresentation, manufacturingPath, manufacturingSections } from "@/lib/manufacturing";
import React, { useState, useCallback, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import Navbar from "@/components/Navbar";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ProductGallery from "@/components/ProductGallery";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, CheckCircle2, Shield, AlertTriangle, ShieldCheck, Microscope, FlaskConical, Stethoscope, FileText, ArrowRight, Award, Download, Loader2 } from "lucide-react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Product } from "@/types/product";
import type { RelatedProduct } from "@/lib/products";
import { getPackPages, getPackPath, getProductPath, getProductSlug, sizeFromName } from "@/lib/productSlug";
import { toast } from "sonner";
import { useTrackProductView } from "@/hooks/useTrackProductView";
import { useLanguage } from "@/context/LanguageContext";
import { featureText } from "@/data/hindi";

interface ProductDetailContentProps {
    product: Product;
    relatedProducts: RelatedProduct[];
    otherPacks: { size: number; href: string }[];
    /** Set on a packing's own page (/products/<product>/<pack>). */
    activePackSlug?: string;
    /** Separate products linked as other sizes, this one included. */
    linkedSizes?: { id: string; label: string; href: string }[];
}

const ProductDetailContent = ({ product, relatedProducts, otherPacks, activePackSlug, linkedSizes = [] }: ProductDetailContentProps) => {
    const family = manufacturingSections.find(page => page.slug === productFamily(product));
    const { tx } = useLanguage();
    // relatedBy comes from lib/relatedProducts.ts as "Also contains …" or "Also in …".
    const relatedReason = (text: string) => {
        const molecules = /^Also contains (.+)$/.exec(text);
        if (molecules) return tx("Also contains {molecules}", { molecules: molecules[1] });
        const category = /^Also in (.+)$/.exec(text);
        return category ? tx("Also in {category}", { category: tx(category[1]) }) : text;
    };
    const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
    const packPages = useMemo(() => getPackPages(product.packVariants), [product.packVariants]);
    const activePack = packPages.find(page => page.slug === activePackSlug)?.pack;
    const heading = activePack ? packHeading(product, activePack) : productHeading(product);
    const mainSizeLabel = product.packLabel?.trim() || sizeFromName(product.name) || "Standard pack";

    const displayProduct = useMemo<Product>(() => {
        if (!activePack) return product;
        return {
            ...product,
            name: heading,
            images: activePack.images?.length ? activePack.images : product.images,
            carton: activePack.carton !== undefined ? activePack.carton : product.carton,
            container: activePack.container !== undefined ? activePack.container : product.container,
            ...(activePack.price !== undefined ? { price: activePack.price } : {}),
            ...(activePack.stock !== undefined
                ? {
                    stock: activePack.stock,
                    availability: activePack.stock > 0 ? "In Stock" : "Out of Stock",
                }
                : {}),
        };
    }, [product, activePack, heading]);

    const enquiryProductLabel = activePack && !activePack.name?.trim()
        ? `${productHeading(product)} (${activePack.label})`
        : heading;

    const activeBadges = [
        { label: "Quality Assured", icon: ShieldCheck, active: product.isQualityAssured, color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10" },
        { label: "GMP Certified", icon: Award, active: product.isGmpCertified, color: "text-blue-600 dark:text-blue-400 bg-blue-500/10" },
        { label: "WHO Approved", icon: CheckCircle2, active: product.isWhoApproved, color: "text-purple-600 dark:text-purple-400 bg-purple-500/10" },
    ].filter(b => b.active);
    const badgeColsClass = activeBadges.length === 1 ? "grid-cols-1" : activeBadges.length === 2 ? "grid-cols-2" : "grid-cols-3";

    // Track product view for analytics
    const productViewData = useMemo(() => ({
        productId: product.id,
        productSlug: product.slug || getProductSlug({ name: product.name }),
        productName: product.name,
        category: product.category,
    }), [product]);
    
    useTrackProductView(productViewData);

    // Every size of this product, for the spec sheet's pack size table.
    const specPackSizes = useMemo(() => {
        const sizes: { label: string; name?: string; href?: string; current?: boolean }[] = [];
        if (packPages.length) {
            sizes.push({ label: mainSizeLabel, name: productHeading(product), href: getProductPath(product), current: !activePack });
            for (const { pack, slug } of packPages) {
                sizes.push({ label: pack.label, name: packHeading(product, pack), href: getPackPath(product, pack), current: slug === activePackSlug });
            }
        }
        if (linkedSizes.length > 1) {
            for (const size of linkedSizes) {
                const isThis = size.id === product.id;
                sizes.push({ label: size.label, href: size.href, name: isThis ? productHeading(product) : undefined, current: isThis && !activePack });
            }
        } else {
            for (const pack of otherPacks) sizes.push({ label: `${pack.size} mL`, href: pack.href });
        }
        if (sizes.length && !sizes.some(size => size.current)) {
            sizes.unshift({ label: activePack?.label || mainSizeLabel, name: heading, current: true });
        }
        return sizes;
    }, [packPages, linkedSizes, otherPacks, product, activePack, activePackSlug, mainSizeLabel, heading]);

    const handleDownloadPDF = useCallback(async () => {
        setIsGeneratingPDF(true);
        try {
            const { generateProductPDF } = await import("@/lib/generateProductPDF");
            await generateProductPDF(displayProduct, { packSizes: specPackSizes });
            toast.success(tx("PDF Downloaded"), {
                description: tx("Product specification sheet has been generated."),
            });
        } catch (error) {
            console.error("PDF generation failed:", error);
            toast.error(tx("Download Failed"), {
                description: tx("Unable to generate PDF. Please try again."),
            });
        } finally {
            setIsGeneratingPDF(false);
        }
    }, [displayProduct, specPackSizes, tx]);

    useGSAP(() => {
        gsap.registerPlugin(ScrollTrigger);

        const tl = gsap.timeline();

        // Staggered entry
        tl.from(".gsap-fade-in", {
            y: 30,
            opacity: 0,
            duration: 0.8,
            stagger: 0.1,
            ease: "power3.out"
        });

    }, { dependencies: [product] });

    return (
        <div className="min-h-screen overflow-x-clip bg-slate-50 dark:bg-black text-foreground selection:bg-orange-500/30">
            <Navbar />

            <main className="pt-24 lg:pt-32 pb-28 md:pb-20">
                {/* Breadcrumb / Navigation */}
                <div className="container mx-auto px-4 lg:px-6 mb-6 sm:mb-8 gsap-fade-in relative z-20">
                    <Link href="/products">
                        <Button variant="ghost" size="sm" className="group text-muted-foreground hover:text-brand-accent pl-0 hover:bg-transparent">
                            <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
                            {tx("Back to Catalog")}
                        </Button>
                    </Link>
                </div>

                <div className="container mx-auto px-4 lg:px-6">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-start">

                        {/* LEFT COLUMN: Sticky Product Imagery */}
                        <div className="lg:col-span-5 min-w-0 w-full lg:sticky lg:top-32 gsap-fade-in">
                            <ProductGallery key={`${product.id}-pack-${activePackSlug ?? "all"}`} product={displayProduct} />

                            {/* Verification Badges */}
                            {activeBadges.length > 0 && (
                                <div className={`grid ${badgeColsClass} gap-2.5 sm:gap-4 mt-4 sm:mt-6`}>
                                    {activeBadges.map((badge, i) => (
                                        <div key={i} className={`flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200/70 dark:border-white/10 ${badge.color} backdrop-blur-sm text-center`}>
                                            <badge.icon className="w-5 h-5 sm:w-6 sm:h-6 mb-1.5 opacity-90" />
                                            <span className="text-[10px] uppercase font-bold tracking-wider">{tx(badge.label)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* RIGHT COLUMN: Product Details & Tabs */}
                        <div className="lg:col-span-7 min-w-0 w-full space-y-6 sm:space-y-8 gsap-fade-in">

                            {/* Header Card Box */}
                            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5 sm:p-7 shadow-sm space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <Badge variant="outline" className="text-brand-accent border-brand-accent/30 bg-brand-accent/5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold uppercase tracking-wider">
                                        {tx(product.category)}
                                    </Badge>
                                    {displayProduct.availability === "In Stock" && (
                                        <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-0 px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-medium">
                                            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                            {tx("Available")}
                                        </Badge>
                                    )}
                                </div>
                                <h1 className="text-[1.5rem] sm:text-3xl md:text-[2.5rem] font-sans font-semibold tracking-tight [font-variant-numeric:lining-nums] text-slate-900 dark:text-white leading-[1.2] break-words">
                                    {heading}
                                </h1>
                                <p className="border-t border-slate-200/70 dark:border-white/10 pt-4 text-sm sm:text-base text-slate-600 dark:text-zinc-300 leading-[1.65] font-normal">
                                    {tx(procurementSummary(product) || product.description)}
                                </p>
                            </div>

                            {packPages.length > 0 && (
                                <nav aria-label={tx("Pack sizes")} className="flex flex-wrap items-center gap-2 text-sm">
                                    <span className="font-semibold text-muted-foreground mr-1">{tx("Pack sizes:")}</span>
                                    {/* The product's own size, on its main page. */}
                                    {activePackSlug ? (
                                        <Link
                                            href={getProductPath(product)}
                                            scroll={false}
                                            className="rounded-full border border-border bg-white dark:bg-white/5 px-3.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand-accent hover:text-brand-accent"
                                        >
                                            {mainSizeLabel}
                                        </Link>
                                    ) : (
                                        <span
                                            aria-current="page"
                                            className="rounded-full border border-brand-deep bg-brand-deep px-3.5 py-1 text-xs font-medium text-white shadow-sm"
                                        >
                                            {mainSizeLabel}
                                        </span>
                                    )}
                                    {packPages.map(({ pack, slug }) => {
                                        const isActive = slug === activePackSlug;
                                        return (
                                            <Link
                                                key={slug}
                                                href={getPackPath(product, pack)}
                                                aria-current={isActive ? "page" : undefined}
                                                scroll={false}
                                                className={`rounded-full border px-3.5 py-1 text-xs font-medium transition-colors ${
                                                    isActive
                                                        ? "border-brand-deep bg-brand-deep text-white shadow-sm"
                                                        : "border-border bg-white dark:bg-white/5 text-foreground hover:border-brand-accent hover:text-brand-accent"
                                                }`}
                                            >
                                                {pack.label}
                                            </Link>
                                        );
                                    })}
                                </nav>
                            )}

                            {(productPresentation(product) || activePack || family) && (
                                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-4 divide-y divide-slate-200/70 dark:divide-white/10 text-sm">
                                    {(productPresentation(product) || activePack) && (
                                        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                {tx("Strength / presentation")}
                                            </span>
                                            <span className="font-semibold text-foreground">
                                                {activePack
                                                    ? [productPresentation(product), activePack.label].filter(Boolean).join(" · ")
                                                    : productPresentation(product)}
                                            </span>
                                        </div>
                                    )}
                                    {family && (
                                        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                {tx("Manufacturing line")}
                                            </span>
                                            <Link
                                                href={manufacturingPath(family.slug)}
                                                className="inline-flex items-center gap-1 font-medium text-brand-accent hover:underline"
                                            >
                                                {tx(family.link)}
                                                <ArrowRight className="w-3.5 h-3.5" />
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            )}
                            {linkedSizes.length > 1 && (
                                <nav aria-label={tx("Other sizes")} className="flex flex-wrap items-center gap-2 text-sm">
                                    <span className="font-semibold text-muted-foreground mr-1">{tx("Other sizes:")}</span>
                                    {linkedSizes.map(size => {
                                        const isActive = size.id === product.id && !activePackSlug;
                                        return isActive ? (
                                            <span
                                                key={size.id}
                                                aria-current="page"
                                                className="rounded-full border border-brand-deep bg-brand-deep px-3.5 py-1 text-xs font-medium text-white shadow-sm"
                                            >
                                                {size.label}
                                            </span>
                                        ) : (
                                            <Link
                                                key={size.id}
                                                href={size.href}
                                                className="rounded-full border border-border bg-white dark:bg-white/5 px-3.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand-accent hover:text-brand-accent"
                                            >
                                                {size.label}
                                            </Link>
                                        );
                                    })}
                                </nav>
                            )}
                            {otherPacks.length > 0 && linkedSizes.length < 2 && (
                                <nav aria-label={tx("Other bottle sizes")} className="flex flex-wrap items-center gap-2.5 text-sm">
                                    <span className="font-semibold text-muted-foreground">{tx("Other bottle sizes:")}</span>
                                    {otherPacks.map(pack => (
                                        <Link
                                            key={pack.size}
                                            href={pack.href}
                                            className="rounded-full border border-border px-3 py-1 text-xs font-medium hover:border-brand-accent hover:text-brand-accent transition-colors"
                                        >
                                            {pack.size} mL
                                        </Link>
                                    ))}
                                </nav>
                            )}
                            <div className="space-y-3">
                                <Button asChild size="lg" className="w-full sm:w-auto h-12 rounded-xl bg-brand-accent hover:bg-brand-accent/90 text-white font-semibold shadow-lg shadow-brand-accent/20">
                                    <Link href={{ pathname: "/contact", query: { product: enquiryProductLabel, productId: product.id, request: "enquiry" }, hash: "contact-form" }}>
                                        {oilPackSize(product.name) ? tx("Request distributor pricing") : tx("Request bulk quotation")} <ArrowRight className="w-4 h-4 ml-2" />
                                    </Link>
                                </Button>
                                <div className="grid grid-cols-2 gap-2.5 md:hidden">
                                    <Button
                                        variant="outline"
                                        size="lg"
                                        onClick={handleDownloadPDF}
                                        disabled={isGeneratingPDF}
                                        className="h-11 rounded-xl border-slate-300 dark:border-white/20"
                                    >
                                        {isGeneratingPDF ? (
                                            <Loader2 className="w-4 h-4 mr-2 animate-spin text-brand-accent" />
                                        ) : (
                                            <Download className="w-4 h-4 mr-2" />
                                        )}
                                        {isGeneratingPDF ? tx("Generating...") : tx("Spec Sheet")}
                                    </Button>
                                    <Button asChild variant="outline" size="lg" className="h-11 rounded-xl border-slate-300 dark:border-white/20">
                                        <Link href={{ pathname: "/contact", query: { product: enquiryProductLabel, productId: product.id, request: "sample" }, hash: "contact-form" }}>
                                            {tx("Request Sample")}
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                            <Separator className="bg-slate-200 dark:bg-white/10" />

                            {/* Information Tabs */}
                            <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm p-1">
                                <Tabs defaultValue="overview" className="w-full">
                                    <TabsList className="grid w-full grid-cols-3 h-auto p-1 bg-slate-100/50 dark:bg-black/40 rounded-xl gap-1">
                                        <TabsTrigger value="overview" className="rounded-lg px-2 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-sm data-[state=active]:bg-white dark:data-[state=active]:bg-neutral-800 data-[state=active]:shadow-sm transition-all duration-300">
                                            <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2 opacity-70 shrink-0" />
                                            {tx("Overview")}
                                        </TabsTrigger>
                                        <TabsTrigger value="clinical" className="rounded-lg px-2 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-sm data-[state=active]:bg-white dark:data-[state=active]:bg-neutral-800 data-[state=active]:shadow-sm transition-all duration-300">
                                            <Stethoscope className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2 opacity-70 shrink-0" />
                                            {tx("Clinical Info")}
                                        </TabsTrigger>
                                        <TabsTrigger value="safety" className="rounded-lg px-2 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-sm data-[state=active]:bg-white dark:data-[state=active]:bg-neutral-800 data-[state=active]:shadow-sm transition-all duration-300">
                                            <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2 opacity-70 shrink-0" />
                                            {tx("Safety")}
                                        </TabsTrigger>
                                    </TabsList>

                                    <div className="p-4 sm:p-6 md:p-8 min-h-[300px] sm:min-h-[400px]">

                                        {/* TAB 1: OVERVIEW */}
                                        <TabsContent value="overview" className="mt-0 space-y-8 animate-in slide-in-from-bottom-2 fade-in duration-500">
                                            <div>
                                                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center">
                                                    <Microscope className="w-5 h-5 mr-2 text-brand-accent" />
                                                    {tx("Product Description")}
                                                </h3>
                                                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                                    {tx(product.detailedDescription || product.description)}
                                                </p>
                                            </div>

                                            <div className="grid sm:grid-cols-2 gap-6">
                                                <div>
                                                    <h4 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4">{tx("Key Features")}</h4>
                                                    <ul className="space-y-3">
                                                        {product.features.filter(f => !f.toLowerCase().includes("price")).map((feature, idx) => (
                                                            <li key={idx} className="flex items-start text-slate-800 dark:text-slate-200">
                                                                <CheckCircle2 className="w-5 h-5 text-emerald-500 mr-3 shrink-0" />
                                                                <span>{featureText(feature, tx)}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                                <div className="bg-slate-50 dark:bg-white/5 rounded-xl p-6 border border-slate-100 dark:border-white/5">
                                                    <h4 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4">{tx("Specifications")}</h4>
                                                    <div className="space-y-4">
                                                        <div className="flex justify-between border-b border-slate-200 dark:border-white/10 pb-2">
                                                            <span className="text-slate-500 dark:text-slate-400">{tx("Dosage Form")}</span>
                                                            <span className="font-medium">{product.dosage}</span>
                                                        </div>
                                                        {product.shelfLife && (
                                                            <div className="flex justify-between border-b border-slate-200 dark:border-white/10 pb-2">
                                                                <span className="text-slate-500 dark:text-slate-400">{tx("Shelf Life")}</span>
                                                                <span className="font-medium">{product.shelfLife}</span>
                                                            </div>
                                                        )}
                                                        {product.storageConditions && (
                                                            <div className="flex justify-between border-b border-slate-200 dark:border-white/10 pb-2">
                                                                <span className="text-slate-500 dark:text-slate-400">{tx("Storage")}</span>
                                                                <span className="font-medium text-right max-w-[55%]">{product.storageConditions}</span>
                                                            </div>
                                                        )}
                                                        {product.strengthVariants && product.strengthVariants.length > 0 && (
                                                            <div className="flex justify-between border-b border-slate-200 dark:border-white/10 pb-2">
                                                                <span className="text-slate-500 dark:text-slate-400">{tx("Strengths")}</span>
                                                                <span className="font-medium text-right">{product.strengthVariants.join(", ")}</span>
                                                            </div>
                                                        )}
                                                        {product.packagingOptions && product.packagingOptions.length > 0 && (
                                                            <div className="flex justify-between pb-2">
                                                                <span className="text-slate-500 dark:text-slate-400">{tx("Packaging")}</span>
                                                                <span className="font-medium text-right">{product.packagingOptions.join(", ")}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </TabsContent>

                                        {/* TAB 2: CLINICAL */}
                                        <TabsContent value="clinical" className="mt-0 space-y-8 animate-in slide-in-from-bottom-2 fade-in duration-500">
                                            <div className="grid md:grid-cols-2 gap-8">
                                                <div>
                                                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center">
                                                        <FlaskConical className="w-5 h-5 mr-2 text-blue-500" />
                                                        {tx("Composition")}
                                                    </h3>
                                                    <div className="p-5 bg-blue-50/50 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-800/30 text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                                                        {product.composition || tx("Standard pharmaceutical composition.")}
                                                    </div>
                                                </div>

                                                <div>
                                                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">{tx("Therapeutic Indications")}</h3>
                                                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
                                                        {product.indications || tx("Indicated for standard treatment protocols as directed by a physician.")}
                                                    </p>
                                                </div>
                                            </div>

                                            <Separator className="bg-slate-200 dark:bg-white/10" />

                                            <div>
                                                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">{tx("Dosage Instructions")}</h3>
                                                <div className="bg-slate-50 dark:bg-white/5 p-6 rounded-xl border-l-4 border-brand-accent">
                                                    <p className="text-slate-700 dark:text-slate-300 italic">
                                                        &quot; {product.dosageInstructions || tx("As prescribed by the registered medical practitioner.")} &quot;
                                                    </p>
                                                </div>
                                            </div>
                                        </TabsContent>

                                        {/* TAB 3: SAFETY */}
                                        <TabsContent value="safety" className="mt-0 space-y-8 animate-in slide-in-from-bottom-2 fade-in duration-500">
                                            {product.sideEffects && (
                                                <div>
                                                    <h3 className="text-lg font-bold text-red-600 dark:text-red-400 mb-4 flex items-center">
                                                        <AlertTriangle className="w-5 h-5 mr-2" />
                                                        {tx("Potential Side Effects")}
                                                    </h3>
                                                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                                                        {product.sideEffects}
                                                    </p>
                                                </div>
                                            )}

                                            <div className="bg-amber-50 dark:bg-amber-900/10 p-6 rounded-xl border border-amber-100 dark:border-amber-800/30">
                                                <h3 className="text-lg font-bold text-amber-700 dark:text-amber-400 mb-4 flex items-center">
                                                    <Shield className="w-5 h-5 mr-2" />
                                                    {tx("Precautions & Warnings")}
                                                </h3>
                                                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                                    {product.precautions || tx("Keep out of reach of children. Store in a cool, dry place.")}
                                                </p>
                                            </div>
                                        </TabsContent>
                                    </div>
                                </Tabs>
                            </div>

                            {/* Desktop Sticky Call to Action Bar (hidden on mobile to avoid bottom navbar overlap) */}
                            <div className="hidden md:flex sticky bottom-6 z-30 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-lg border border-slate-200 dark:border-white/10 p-4 rounded-2xl shadow-xl flex-row gap-4 items-center justify-between">
                                <div className="hidden sm:block">
                                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{tx("Interested in this product?")}</p>
                                    <p className="text-sm font-bold text-slate-900 dark:text-white">{tx("Bulk orders available")}</p>
                                </div>
                                <div className="flex flex-wrap w-full sm:w-auto gap-2 sm:gap-3">
                                    <Button
                                        variant="outline"
                                        size="lg"
                                        onClick={handleDownloadPDF}
                                        disabled={isGeneratingPDF}
                                        className="border-slate-300 dark:border-white/20 hover:bg-slate-100 dark:hover:bg-white/10 rounded-xl"
                                    >
                                        {isGeneratingPDF ? (
                                            <Loader2 className="w-4 h-4 mr-2 animate-spin text-brand-accent" />
                                        ) : (
                                            <Download className="w-4 h-4 mr-2" />
                                        )}
                                        <span className="hidden sm:inline">
                                            {isGeneratingPDF ? tx("Generating PDF...") : tx("Spec Sheet")}
                                        </span>
                                        <span className="sm:hidden">
                                            {isGeneratingPDF ? "..." : "PDF"}
                                        </span>
                                    </Button>
                                    <Link href={{ pathname: "/contact", query: { product: enquiryProductLabel, productId: product.id, request: "sample" }, hash: "contact-form" }} className="flex-1 sm:flex-none">
                                        <Button variant="outline" size="lg" className="border-slate-300 dark:border-white/20 hover:bg-slate-100 dark:hover:bg-white/10 rounded-xl">
                                            {tx("Request Sample")}
                                        </Button>
                                    </Link>
                                </div>
                            </div>

                        </div>
                    </div>
                </div>
            </main>

            {/* RELATED PRODUCTS SECTION */}
            <section className="py-20 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-black relative z-10">
                <div className="container mx-auto px-4 lg:px-6">
                    <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
                        <div>
                            <h2 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white mb-2">
                                {tx("Related Products")}
                            </h2>
                            <p className="text-slate-600 dark:text-slate-400">
                                {tx("Medicines with the same molecule, or more from {category}", { category: tx(product.category) })}
                            </p>
                        </div>
                        <Link href="/products" className="hidden md:flex items-center text-brand-accent font-semibold hover:underline">
                            {tx("View All Products")} <ArrowRight className="w-4 h-4 ml-2" />
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {relatedProducts.map((relatedProduct) => (
                            <Link
                                href={getProductPath(relatedProduct)}
                                key={relatedProduct.id}
                                className="group block bg-slate-50 dark:bg-neutral-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/5 hover:border-brand-accent/50 dark:hover:border-brand-accent/50 transition-all duration-300 hover:shadow-xl hover:shadow-brand-accent/5"
                            >
                                <div className="aspect-[4/3] relative p-6 bg-white dark:bg-white/5 flex items-center justify-center">
                                    <Image
                                        src={relatedProduct.images[0]}
                                        alt={relatedProduct.name}
                                        fill
                                        className="object-contain p-4 transition-transform duration-500 group-hover:scale-110"
                                        sizes="(max-width: 768px) 100vw, 25vw"
                                    />
                                    <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <div className="w-8 h-8 rounded-full bg-brand-deep text-white flex items-center justify-center shadow-lg">
                                            <ArrowRight className="w-4 h-4 -rotate-45 group-hover:rotate-0 transition-transform duration-300" />
                                        </div>
                                    </div>
                                </div>
                                <div className="p-5">
                                    {relatedProduct.relatedBy && (
                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-accent mb-2 line-clamp-1">
                                            {relatedReason(relatedProduct.relatedBy)}
                                        </p>
                                    )}
                                    <h3 className="font-bold text-slate-900 dark:text-white mb-2 line-clamp-2 group-hover:text-brand-accent transition-colors">
                                        {relatedProduct.name}
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                                        {relatedProduct.description}
                                    </p>
                                </div>
                            </Link>
                        ))}
                        {/* Fallback if no related products found */}
                        {relatedProducts.length === 0 && (
                            <div className="col-span-full text-center py-10 text-slate-500 dark:text-slate-400">
                                <p>{tx("View our full catalog for more medicines.")}</p>
                                <Link href="/products" className="inline-block mt-4 text-brand-accent hover:underline">{tx("Browse Catalog")}</Link>
                            </div>
                        )}
                    </div>
                    <Link href="/products" className="md:hidden flex items-center justify-center mt-8 text-brand-accent font-semibold hover:underline">
                        {tx("View All Products")} <ArrowRight className="w-4 h-4 ml-2" />
                    </Link>
                </div>
            </section>

        </div>
    );
};

export default ProductDetailContent;
