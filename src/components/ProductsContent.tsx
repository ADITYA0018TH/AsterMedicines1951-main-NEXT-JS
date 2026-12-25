"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams, usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";

import {
    Download, GitCompare, Send, Loader2, Search, Filter, X,
    Box, Check, ArrowUpRight, FlaskConical, Microscope, Atom
} from "lucide-react";
import { matchesCatalogueSearch } from "@/lib/catalogueSearch";
import type { Product } from "@/types/product";
import { cn } from "@/lib/utils";
import { getProductCarton } from "@/data/productCartons";
import { getProductPath } from "@/lib/productSlug";
import { manufacturingSections, manufacturingPath, productHeading, productPresentation } from "@/lib/manufacturing";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useLanguage } from "@/context/LanguageContext";
import { featureText } from "@/data/hindi";

// Dynamic Imports
const ProductComparison = dynamic(() => import("@/components/ProductComparison"), { ssr: false });
const BulkInquiryForm = dynamic(() => import("@/components/BulkInquiryForm"), { ssr: false });

// --- Sub-Component: Technical Image Placeholder ---
const ProductImage = ({ src, alt }: { src: string; alt: string }) => {
    const [error, setError] = useState(false);
    const { tx } = useLanguage();

    if (error || !src) {
        return (
            <div className="w-full h-full flex flex-col items-center justify-center bg-secondary/20 border border-dashed border-border/50 text-muted-foreground/40">
                <FlaskConical className="w-10 h-10 mb-2 opacity-50" />
                <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{tx("No Preview")}</span>
            </div>
        );
    }

    return (
        <Image
            src={src}
            alt={alt}
            fill
            onError={() => setError(true)}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-contain p-8 transition-transform duration-700 ease-out group-hover:scale-110"
        />
    );
};

// --- Sub-Component: Minimalist Sidebar ---
const FilterSidebar = ({
    categories,
    selectedCategory,
    onSelect
}: {
    categories: string[],
    selectedCategory: string,
    onSelect: (c: string) => void
}) => {
    const { tx } = useLanguage();
    return (
    <div className="space-y-8">
        <nav aria-label={tx("Injection catalogues")} className="grid gap-2">
            {manufacturingSections.slice(2).map(page => <Link key={page.slug} className="text-sm underline" href={manufacturingPath(page.slug)}>{tx(page.link)}</Link>)}
        </nav>
        <div>
            <h2 className="text-xs font-mono font-semibold text-muted-foreground uppercase tracking-widest mb-6 flex items-center gap-2">
                <Filter className="w-3 h-3" />
                {tx("Classification")}
            </h2>
            <div className="space-y-1 border-l border-border/50 ml-1.5">
                {categories.map((category) => (
                    <button
                        key={category}
                        onClick={() => onSelect(category)}
                        className={cn(
                            "group flex items-center justify-between w-full text-left pl-4 pr-2 py-2 text-sm transition-all duration-300 border-l -ml-px",
                            selectedCategory === category
                                ? "border-brand-accent text-brand-accent font-medium bg-brand-accent/5"
                                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                        )}
                    >
                        {tx(category)}
                        {selectedCategory === category && (
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-accent animate-pulse" />
                        )}
                    </button>
                ))}
            </div>
        </div>

        <div className="p-5 bg-card border border-border rounded-lg shadow-sm">
            <div className="flex items-center gap-2 mb-3 text-foreground">
                <Microscope className="w-4 h-4" />
                <h3 className="text-sm font-semibold">{tx("Lab Services")}</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                {tx("Require a custom compound? We offer white-label manufacturing and custom dosage formulation.")}
            </p>
            <Button asChild variant="outline" size="sm" className="w-full text-xs h-8 border-border hover:bg-secondary">
                <Link href="/contact?request=formulary#contact-form">{tx("Request Formulary")}</Link>
            </Button>
        </div>
    </div>
    );
};

// Reads ?q= and ?category= in the browser and hands them to the catalogue. It sits in its own
// Suspense boundary so the rest of the page can be served as static HTML: useSearchParams
// would otherwise make Next render the whole catalogue in the browser.
const SearchParamsSync = ({ onChange }: { onChange: (query: string, category: string) => void }) => {
    const searchParams = useSearchParams();
    useEffect(() => {
        onChange(searchParams.get("q") || "", searchParams.get("category") || "All");
    }, [searchParams, onChange]);
    return null;
};

const selectionKey = "aster.catalogue.selectedProductIds";
const selectionLimit = 10;

// --- Main Component ---
const ProductsContent = ({ products }: { products: Product[] }) => {
    const pathname = usePathname();
    const { tx } = useLanguage();

    // Start unfiltered (that is the cached HTML); SearchParamsSync applies the URL's filters.
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");
    const syncFromURL = useCallback((query: string, category: string) => {
        setSearchQuery(query);
        setSelectedCategory(category);
    }, []);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    useEffect(() => {
        try {
            const saved: unknown = JSON.parse(sessionStorage.getItem(selectionKey) || "[]");
            if (Array.isArray(saved)) {
                const ids = saved.filter((id): id is string => typeof id === "string");
                setSelectedIds([...new Set(ids)].slice(0, selectionLimit));
            }
        } catch {
            // A blocked store or invalid entry leaves the selection in memory.
        }
    }, []);

    const selectedProducts = useMemo(() => {
        const byId = new Map(products.map(product => [product.id, product]));
        return selectedIds.flatMap(id => byId.get(id) || []);
    }, [products, selectedIds]);

    function saveSelection(items: Product[]) {
        const ids = items.map(product => product.id);
        setSelectedIds(ids);
        try {
            if (ids.length) sessionStorage.setItem(selectionKey, JSON.stringify(ids));
            else sessionStorage.removeItem(selectionKey);
        } catch {
            // Selection remains usable when browser storage is unavailable.
        }
    }

    // Sync URL with state changes
    const updateURL = useCallback((query: string, category: string) => {
        const params = new URLSearchParams();
        if (query) params.set("q", query);
        if (category && category !== "All") params.set("category", category);
        
        const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
        if (newUrl !== window.location.pathname + window.location.search) {
            window.history.replaceState(null, "", newUrl);
        }
    }, [pathname]);

    // Update URL when search or category changes
    useEffect(() => {
        const debounceTimer = setTimeout(() => {
            updateURL(searchQuery, selectedCategory);
        }, 300);
        return () => clearTimeout(debounceTimer);
    }, [searchQuery, selectedCategory, updateURL]);


    const [catalogueStatus, setCatalogueStatus] = useState("");
    const [downloadScope, setDownloadScope] = useState<"full" | "selected" | null>(null);
    const [catalogueTheme, setCatalogueTheme] = useState<"corporate" | "cartoonish">("corporate");
    const [pdfCategoryScope, setPdfCategoryScope] = useState<string>("All");
    async function downloadCatalogue(scope: "full" | "selected") {
        const items = scope === "selected" ? selectedProducts : products;
        if (!items.length || downloadScope) return;
        setDownloadScope(scope);
        setCatalogueStatus(tx("Loading products…"));
        try {
            const { generateProductCatalogue } = await import("@/lib/generateProductPDF");
            await generateProductCatalogue(
                items,
                (current, total) => setCatalogueStatus(tx("Preparing product {current} of {total}…", { current, total })),
                scope,
                {
                    theme: catalogueTheme,
                    categoryFilter: scope === "full" ? pdfCategoryScope : "All",
                }
            );
        } catch {
            toast.error(tx("Could not generate the catalogue. Please try again."));
        } finally {
            setCatalogueStatus("");
            setDownloadScope(null);
        }
    }

    const categories = useMemo(() => ["All", ...Array.from(new Set(products.map(p => p.category))).sort()], [products]);

    const filteredProducts = useMemo(() => {
        return products.filter(product => {
            const matchesCategory = selectedCategory === "All" || product.category === selectedCategory;
            return matchesCategory && matchesCatalogueSearch(product, searchQuery);
        });
    }, [products, selectedCategory, searchQuery]);

    const toggleProductSelection = (product: Product) => {
        const isSelected = selectedProducts.some(p => p.id === product.id);
        if (isSelected) {
            saveSelection(selectedProducts.filter(p => p.id !== product.id));
        } else {
            if (selectedProducts.length >= selectionLimit) {
                toast.warning(tx("Capacity Reached"), { description: tx("Maximum 10 items allowed for analysis.") });
                return;
            }
            saveSelection([...selectedProducts, product]);
        }
    };

    // --- GSAP Animations ---
    useGSAP(() => {
        gsap.registerPlugin(ScrollTrigger);

        // 1. Grid Entry Animation
        if (filteredProducts.length > 0) {
            // Movement only: fading from opacity 0 kept the cards (and their photos) invisible
            // until this script ran, which delayed the largest paint.
            gsap.fromTo(".product-card",
                { y: 50 },
                {
                    y: 0,
                    duration: 0.6,
                    stagger: 0.05,
                    ease: "power3.out",
                    scrollTrigger: {
                        trigger: ".products-grid",
                        start: "top 90%",
                    }
                }
            );
        }
    }, [filteredProducts]);

    return (
        <div className="min-h-screen overflow-x-clip bg-background text-foreground">
            <Navbar />
            <Suspense fallback={null}>
                <SearchParamsSync onChange={syncFromURL} />
            </Suspense>

            {/* --- Section 1: Sticky "Curtain" Hero (Fixed at back) --- */}
            {/* We use 'sticky top-0' and a defined height. 
                The next section will scroll OVER this one because of z-index stacking context 
                if we manipulate it right, or we just rely on the visual sticky behavior. 
            */}
            <section className="sticky top-0 z-0 min-h-[75vh] sm:h-[85vh] w-full overflow-hidden bg-background flex flex-col justify-center pt-24 pb-12 sm:py-0 border-b border-border/10">
                {/* Abstract Background Elements */}
                <div className="absolute inset-0 z-[-1]">
                    <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-brand-accent/5 rounded-full blur-[120px] animate-pulse" style={{ animationDuration: '8s' }} />
                    <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-[100px]" />
                    {/* Grid Pattern */}
                    <div className="absolute inset-0 bg-[linear-gradient(rgba(0,0,0,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.02)_1px,transparent_1px)] bg-[size:40px_40px]" />
                </div>

                <div className="container mx-auto px-4 sm:px-6 relative z-10 text-center">


                    <h1 className="text-[2.15rem] leading-[1.12] sm:text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight mb-5 sm:mb-8 break-words">
                        {tx("Pharmaceutical")} <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-accent via-brand-accent/80 to-brand-accent/50">
                            {tx("Product Catalogue")}
                        </span>
                    </h1>

                    <p className="text-base sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-8 sm:mb-12 font-light">
                        {tx("Browse injections, syrups and baby care products by name or category.")}
                    </p>

                    <div className="mb-6 flex flex-wrap items-center justify-center gap-2.5">
                        <Select
                            value={catalogueTheme}
                            onValueChange={(value) => setCatalogueTheme(value as "corporate" | "cartoonish")}
                        >
                            <SelectTrigger
                                aria-label={tx("Catalogue PDF Theme")}
                                className="w-[180px] rounded-full bg-background/80 backdrop-blur border-border/60 text-xs sm:text-sm h-10"
                            >
                                <SelectValue placeholder={tx("PDF Theme")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="corporate">{tx("Corporate Clean PDF")}</SelectItem>
                                <SelectItem value="cartoonish">{tx("Cartoonish Illustrated")}</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select
                            value={pdfCategoryScope}
                            onValueChange={setPdfCategoryScope}
                        >
                            <SelectTrigger
                                aria-label={tx("Visual Aid Category Filter")}
                                className="w-[185px] rounded-full bg-background/80 backdrop-blur border-border/60 text-xs sm:text-sm h-10"
                            >
                                <SelectValue placeholder={tx("All Categories")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="All">{tx("Full Formulary (All)")}</SelectItem>
                                {categories
                                    .filter((c) => c !== "All")
                                    .map((cat) => (
                                        <SelectItem key={cat} value={cat}>
                                            {tx("Visual Aid: {category}", { category: tx(cat) })}
                                        </SelectItem>
                                    ))}
                            </SelectContent>
                        </Select>

                        <Button
                            className="rounded-full max-w-full whitespace-normal h-10 px-5"
                            onClick={() => downloadCatalogue("full")}
                            disabled={!!downloadScope || !products.length}
                        >
                            {downloadScope === "full" ? <Loader2 className="animate-spin shrink-0" aria-hidden="true" /> : <Download className="shrink-0" aria-hidden="true" />}
                            <span aria-live="polite">{downloadScope === "full" ? catalogueStatus : tx("Download Product Catalogue (PDF)")}</span>
                        </Button>
                    </div>

                    {/* Main Search Input */}
                    <div className="max-w-xl mx-auto">
                        <div className="relative group">
                            <input
                                type="text"
                                placeholder={tx("Search by name, composition, strength or pack size...")}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full h-12 sm:h-14 pl-11 sm:pl-14 pr-10 rounded-2xl bg-white/50 dark:bg-black/20 border border-border/50 backdrop-blur-xl shadow-lg focus:ring-2 focus:ring-brand-accent focus:border-brand-accent transition-all text-sm sm:text-lg placeholder:text-muted-foreground/60"
                            />
                            <Search className="absolute left-3.5 sm:left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground group-focus-within:text-brand-accent transition-colors" />
                            {searchQuery && (
                                <button
                                    aria-label={tx("Clear search")}
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-muted/50 rounded-full"
                                >
                                    <X className="w-4 h-4 text-muted-foreground" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {/* --- Section 2: Scrollable Product Layer (The Curtain) --- */}
            <main className="relative z-10 bg-background min-h-screen border-t border-border shadow-[0_-50px_100px_rgba(0,0,0,0.1)] rounded-t-[2rem] sm:rounded-t-[3rem] mt-[-5vh]">
                <div className="container mx-auto px-4 sm:px-6 py-12 sm:py-20">
                    <div className="flex flex-col lg:flex-row gap-12">

                        {/* Sidebar */}
                        <aside className="hidden lg:block w-64 flex-shrink-0 sticky top-32 self-start h-[calc(100vh-10rem)] overflow-y-auto pr-4 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
                            <FilterSidebar
                                categories={categories}
                                selectedCategory={selectedCategory}
                                onSelect={setSelectedCategory}
                            />
                        </aside>

                        {/* Mobile Header */}
                        <div className="lg:hidden flex items-center justify-between mb-8 pb-4 border-b border-border">
                            <div className="flex items-center gap-2">
                                <Atom className="w-5 h-5 text-brand-accent" />
                                <span className="font-semibold">{tx("{count} Compounds", { count: filteredProducts.length })}</span>
                            </div>
                            <Sheet>
                                <SheetTrigger asChild>
                                    <Button variant="outline" size="sm" className="gap-2">
                                        <Filter className="w-4 h-4" /> {tx("Filter")}
                                    </Button>
                                </SheetTrigger>
                                <SheetContent side="left">
                                    <SheetHeader className="mb-8">
                                        <SheetTitle>{tx("Catalog Filters")}</SheetTitle>
                                    </SheetHeader>
                                    <FilterSidebar
                                        categories={categories}
                                        selectedCategory={selectedCategory}
                                        onSelect={setSelectedCategory}
                                    />
                                </SheetContent>
                            </Sheet>
                        </div>

                        {/* Product Grid */}
                        <div className="flex-1">
                            {filteredProducts.length === 0 ? (
                                <div className="h-96 flex flex-col items-center justify-center border border-dashed border-border rounded-2xl bg-secondary/5">
                                    <div className="p-4 bg-secondary rounded-full mb-4">
                                        <Search className="w-6 h-6 text-muted-foreground" />
                                    </div>
                                    <h2 className="text-lg font-medium">{tx("No results found")}</h2>
                                    <Button variant="link" onClick={() => { setSearchQuery(""); setSelectedCategory("All"); }}>
                                        {tx("Reset Search Criteria")}
                                    </Button>
                                </div>
                            ) : (
                                <div className="products-grid grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-10">
                                    {filteredProducts.map((product) => {
                                        const isSelected = selectedProducts.some(p => p.id === product.id);
                                        return (
                                            <div
                                                key={product.id}
                                                className="product-card group flex flex-col"
                                            >
                                                <div className="relative mb-4">
                                                    {/* Card Image Area */}
                                                    <Link
                                                        href={getProductPath(product)}
                                                        className="block aspect-[4/3] bg-white dark:bg-secondary/10 border border-border/60 rounded-xl overflow-hidden relative shadow-sm transition-all duration-500 hover:shadow-xl hover:border-brand-accent/30"
                                                    >
                                                        <ProductImage src={product.images?.[0] || ""} alt={product.name} />

                                                        {/* Category Badge */}
                                                        <div className="absolute top-4 left-4">
                                                            <Badge variant="outline" className="bg-white/50 dark:bg-black/60 backdrop-blur-[2px] border-black/10 dark:border-white/20 shadow-sm text-xs font-normal">
                                                                {tx(product.category)}
                                                            </Badge>
                                                        </div>

                                                        {/* Hover Details Overlay */}
                                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center backdrop-blur-[2px]">
                                                            <div className="transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300">
                                                                <Button variant="secondary" size="sm" className="rounded-full gap-2">
                                                                    {tx("View Analysis")} <ArrowUpRight className="w-3 h-3" />
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    </Link>

                                                    {getProductCarton(product) && (
                                                        <Link href={getProductPath(product)}
                                                            className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium shadow-sm hover:text-brand-accent">
                                                            <Box size={15} aria-hidden="true" />{tx("360° view")}<span className="sr-only"> {product.name}</span>
                                                        </Link>
                                                    )}

                                                    {/* Selection Action Button (Floating outside card) */}
                                                    <button
                                                        aria-pressed={isSelected}
                                                        aria-label={tx(isSelected ? "Remove {name}" : "Select {name}", { name: product.name })}
                                                        onClick={() => toggleProductSelection(product)}
                                                        className={cn(
                                                            "absolute -bottom-3 right-4 z-20 h-10 w-10 rounded-full flex items-center justify-center shadow-lg transition-all duration-300 border",
                                                            isSelected
                                                                ? "bg-brand-deep text-white border-brand-deep rotate-0 scale-110"
                                                                : "bg-background text-muted-foreground border-border hover:text-foreground hover:scale-110"
                                                        )}
                                                        title={isSelected ? tx("Remove") : tx("Select for Compare")}
                                                    >
                                                        {isSelected ? <Check className="w-5 h-5" /> : <span className="text-xl">+</span>}
                                                    </button>
                                                </div>

                                                {/* Card Content */}
                                                <div className="px-1">
                                                    <div className="flex justify-between items-start mb-1">
                                                        <Link href={getProductPath(product)} className="font-bold text-lg text-foreground hover:text-brand-accent transition-colors line-clamp-1">
                                                            {productHeading(product)}
                                                        </Link>
                                                    </div>
                                                    <p className="text-sm text-muted-foreground line-clamp-2 mb-3 min-h-[2.5rem]">
                                                        {tx(product.description)}
                                                    </p>

                                                    <div className="flex items-center gap-3 pt-3 border-t border-border/40">
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] uppercase text-muted-foreground font-mono">{tx("Strength / presentation")}</span>
                                                            <span className="text-xs font-semibold">{productPresentation(product) || tx('Enquire for presentation')}</span>
                                                        </div>
                                                        <div className="w-px h-6 bg-border/60" />
                                                        <div className="flex gap-1 flex-wrap">
                                                            {product.features.filter(f => !f.toLowerCase().includes("price")).slice(0, 2).map((f, i) => (
                                                                <span key={i} className="text-[10px] bg-secondary px-1.5 py-0.5 rounded text-foreground/75">
                                                                    {featureText(f, tx)}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </main>

            {/* --- Section 3: Floating Command Center --- */}
            <div className={cn(
                "fixed bottom-8 left-0 right-0 z-50 flex justify-center pointer-events-none transition-all duration-500",
                selectedProducts.length > 0 ? "translate-y-0 opacity-100" : "hidden"
            )}>
                <div className="pointer-events-auto bg-foreground/95 backdrop-blur-xl text-background rounded-2xl shadow-2xl p-2 flex flex-wrap justify-center items-center gap-1 sm:gap-4 border border-white/10 ring-1 ring-black/10 max-w-[90vw]">
                    <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-3 pl-2">
                        <span className="text-[10px] uppercase tracking-wider opacity-60 font-mono hidden md:block">{tx("Selection")}</span>
                        <div className="flex items-center gap-2">
                            <Badge variant="default" className="bg-brand-accent hover:bg-brand-accent text-white h-5 px-1.5">
                                {selectedProducts.length}
                            </Badge>
                            <span className="text-sm font-semibold">{tx("Products")}</span>
                        </div>
                    </div>

                    <div className="h-8 w-px bg-background/20 hidden md:block"></div>

                    <div className="flex flex-wrap justify-center items-center gap-1">
                        <Button size="sm" variant="ghost" className="rounded-xl hover:text-white hover:bg-white/10"
                            disabled={!!downloadScope} onClick={() => downloadCatalogue("selected")}>
                            {downloadScope === "selected" ? <Loader2 className="animate-spin" /> : <Download />}
                            <span aria-live="polite">{downloadScope === "selected" ? catalogueStatus : tx("Download Selected PDF")}</span>
                        </Button>
                        <ProductComparison
                            products={selectedProducts.slice(0, 3)}
                            onRemove={id => saveSelection(selectedProducts.filter(p => p.id !== id))}
                            disabled={selectedProducts.length < 2 || selectedProducts.length > 3}
                            triggerClassName={cn(buttonVariants({ variant: "ghost", size: "sm" }), "text-background/90 hover:text-white hover:bg-white/10 h-10 px-4 rounded-xl")}
                            trigger={
                                <span className="flex items-center gap-2">
                                    <GitCompare className="w-4 h-4" /> {tx("Compare")}
                                </span>
                            }
                        />

                        <BulkInquiryForm
                            selectedProducts={selectedProducts}
                            triggerClassName={cn(buttonVariants({ size: "sm" }), "bg-brand-accent hover:bg-brand-accent/90 text-white h-10 px-6 rounded-xl shadow-lg shadow-brand-accent/20")}
                            trigger={
                                <span className="flex items-center gap-2">
                                    <Send className="w-4 h-4" /> {tx("Inquire")}
                                </span>
                            }
                        />

                        <Button
                            aria-label={tx("Clear selected products")}
                            onClick={() => saveSelection([])}
                            variant="ghost"
                            size="icon"
                            className="h-10 w-10 text-background/40 hover:text-red-400 hover:bg-red-400/10 rounded-xl ml-1"
                        >
                            <X className="w-5 h-5" />
                        </Button>
                    </div>
                </div>
            </div>

            <Footer />
        </div>
    );
};

export default ProductsContent;
