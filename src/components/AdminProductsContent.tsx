"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Plus,
    Pencil,
    Trash2,
    MessageSquare,
    ArrowLeft,
    Download,
    Upload,
    ChevronLeft,
    ChevronRight,
    Search,
    RefreshCw,
    SlidersHorizontal,
    AlertTriangle,
    PackageCheck,
    QrCode,
    Copy,
    ExternalLink,
    FileSpreadsheet,
} from "lucide-react";
import * as XLSX from "xlsx-js-style";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AdminProductForm from "@/components/AdminProductForm";
import {
    MorphingDialog,
    MorphingDialogClose,
    MorphingDialogContainer,
    MorphingDialogContent,
    MorphingDialogDescription,
    MorphingDialogTitle,
} from "@/components/ui/morphing-dialog";
import { generateQrCodeDataUrl, downloadQrCode } from "@/lib/qrCode";
import { generateQrSheetPDF } from "@/lib/generateQrSheetPDF";
import { getPackPages, getPackPath, getProductPath } from "@/lib/productSlug";
import type { ProductPackVariant } from "@/types/product";

interface Product {
    _id: string;
    packVariants?: ProductPackVariant[];
    /** Set on a packing's QR code: the packing's own page. */
    path?: string;
    sizeGroup?: string;
    packLabel?: string;
    slug?: string;
    name: string;
    description: string;
    price: number;
    category: string;
    images: string[];
    stock: number;
    featured: boolean;
    strengthVariants?: string[];
    packagingOptions?: string[];
}

type SortBy = "name-asc" | "name-desc" | "price-asc" | "price-desc" | "stock-asc" | "stock-desc";
type StockFilter = "all" | "in" | "low" | "out";
type ExportMode = "all" | "visible" | "selected";

const EXCEL_HEADERS = [
    "ID",
    "Slug",
    "Name",
    "Category",
    "Price",
    "Stock",
    "Featured",
    "Strengths",
    "Pack Sizes",
    "Description",
];

const SITE_ORIGIN = "https://astermedicines.com";

const AdminProductsContent = () => {
    const queryClient = useQueryClient();
    const router = useRouter();

    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [importing, setImporting] = useState(false);
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [stockFilter, setStockFilter] = useState<StockFilter>("all");
    const [sortBy, setSortBy] = useState<SortBy>("name-asc");
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [qrProduct, setQrProduct] = useState<Product | null>(null);
    const [qrPreviewUrl, setQrPreviewUrl] = useState("");
    const [qrLoading, setQrLoading] = useState(false);
    const [exportingQrSheet, setExportingQrSheet] = useState(false);

    useEffect(() => {
        if (!qrProduct) {
            setQrPreviewUrl("");
            return;
        }
        let cancelled = false;
        setQrLoading(true);
        const link = `${SITE_ORIGIN}${getProductPath(qrProduct)}`;
        generateQrCodeDataUrl(link, { size: 512 })
            .then((url) => {
                if (!cancelled) setQrPreviewUrl(url);
            })
            .catch(() => {
                if (!cancelled) toast.error("Failed to generate carton QR code");
            })
            .finally(() => {
                if (!cancelled) setQrLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [qrProduct]);

    useEffect(() => {
        const timeout = setTimeout(() => {
            setDebouncedSearch(search.trim().toLowerCase());
        }, 250);
        return () => clearTimeout(timeout);
    }, [search]);

    const { data: responseData, isLoading, isFetching, refetch, dataUpdatedAt } = useQuery({
        queryKey: ["admin-products", page, limit],
        queryFn: async () => {
            const response = await fetch(`/api/products?page=${page}&limit=${limit}`);
            if (!response.ok) throw new Error("Failed to fetch products");
            return response.json();
        },
    });

    const products: Product[] = responseData?.products || [];
    const pagination = responseData?.pagination;

    const categories = useMemo<string[]>(() => {
        const categorySet = new Set<string>();
        products.forEach((product) => {
            if (typeof product.category === "string" && product.category.trim()) {
                categorySet.add(product.category);
            }
        });

        return Array.from(categorySet).sort((a, b) => a.localeCompare(b));
    }, [products]);

    const displayedProducts = useMemo(() => {
        let list = [...products] as Product[];

        if (debouncedSearch) {
            list = list.filter((product) => {
                const packs = (product.packVariants || []).map(pack => `${pack.name || ""} ${pack.label}`).join(" ");
                const haystack = `${product.name} ${packs} ${product.category} ${product.description}`.toLowerCase();
                return haystack.includes(debouncedSearch);
            });
        }

        if (categoryFilter !== "all") {
            list = list.filter((product) => product.category === categoryFilter);
        }

        if (stockFilter === "in") {
            list = list.filter((product) => product.stock > 0);
        }

        if (stockFilter === "low") {
            list = list.filter((product) => product.stock > 0 && product.stock < 10);
        }

        if (stockFilter === "out") {
            list = list.filter((product) => product.stock <= 0);
        }

        if (sortBy === "name-asc") {
            list.sort((a, b) => a.name.localeCompare(b.name));
        }
        if (sortBy === "name-desc") {
            list.sort((a, b) => b.name.localeCompare(a.name));
        }
        if (sortBy === "price-asc") {
            list.sort((a, b) => a.price - b.price);
        }
        if (sortBy === "price-desc") {
            list.sort((a, b) => b.price - a.price);
        }
        if (sortBy === "stock-asc") {
            list.sort((a, b) => a.stock - b.stock);
        }
        if (sortBy === "stock-desc") {
            list.sort((a, b) => b.stock - a.stock);
        }

        return list;
    }, [products, debouncedSearch, categoryFilter, stockFilter, sortBy]);

    // Each packing is stored inside its product but listed as its own row.
    const packRowsFor = (product: Product) => {
        const parentText = `${product.name} ${product.category} ${product.description}`.toLowerCase();
        return getPackPages(product.packVariants).filter(({ pack }) => {
            const stock = pack.stock ?? product.stock;
            if (stockFilter === "in" && stock <= 0) return false;
            if (stockFilter === "low" && !(stock > 0 && stock < 10)) return false;
            if (stockFilter === "out" && stock > 0) return false;
            if (!debouncedSearch || parentText.includes(debouncedSearch)) return true;
            return `${pack.name || ""} ${pack.label}`.toLowerCase().includes(debouncedSearch);
        });
    };

    // Counts include every packing row, not just the products they belong to.
    const metrics = useMemo(() => {
        const rows = displayedProducts.flatMap((product) => [
            { stock: product.stock, featured: product.featured },
            ...packRowsFor(product).map(({ pack }) => ({ stock: pack.stock ?? product.stock, featured: product.featured })),
        ]);
        const total = rows.length;
        const lowStock = rows.filter((row) => row.stock > 0 && row.stock < 10).length;
        const outOfStock = rows.filter((row) => row.stock <= 0).length;
        const featured = rows.filter((row) => row.featured).length;

        return { total, lowStock, outOfStock, featured };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [displayedProducts, debouncedSearch, stockFilter]);

    useEffect(() => {
        setSelectedIds((prev) => {
            const next = prev.filter((id) => displayedProducts.some((product) => product._id === id));
            if (next.length === prev.length && next.every((id, index) => id === prev[index])) {
                return prev;
            }
            return next;
        });
    }, [displayedProducts]);

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            const response = await fetch(`/api/products/${id}`, {
                method: "DELETE",
            });
            if (!response.ok) throw new Error("Failed to delete product");
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["admin-products"] });
            toast.success("Product deleted successfully");
        },
        onError: () => toast.error("Failed to delete product"),
    });

    const deletePackMutation = useMutation({
        mutationFn: async ({ product, index }: { product: Product; index: number }) => {
            const response = await fetch(`/api/products/${product._id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ packVariants: (product.packVariants || []).filter((_, i) => i !== index) }),
            });
            if (!response.ok) throw new Error("Failed to remove packing");
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["admin-products"] });
            toast.success("Packing removed");
        },
        onError: () => toast.error("Failed to remove packing"),
    });

    const handleSelectAll = (checked: boolean | "indeterminate") => {
        if (checked === true) {
            setSelectedIds(displayedProducts.map((product) => product._id));
            return;
        }
        setSelectedIds([]);
    };

    const handleSelectOne = (checked: boolean | "indeterminate", id: string) => {
        if (checked === true) {
            setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
            return;
        }
        setSelectedIds((prev) => prev.filter((prevId) => prevId !== id));
    };

    const handleResetFilters = () => {
        setSearch("");
        setCategoryFilter("all");
        setStockFilter("all");
        setSortBy("name-asc");
    };

    const exportExcelWorkbook = (items: Product[], fileName: string) => {
        const rows = items.map((product) => [
            product._id,
            product.slug || "",
            product.name,
            product.category,
            Number(product.price) || 0,
            Number(product.stock) || 0,
            product.featured ? "Yes" : "No",
            (product.strengthVariants || []).join(" | "),
            (product.packagingOptions || []).join(" | "),
            product.description || "",
        ]);

        const worksheet = XLSX.utils.aoa_to_sheet([EXCEL_HEADERS, ...rows]);
        worksheet["!cols"] = [
            { wch: 26 },
            { wch: 30 },
            { wch: 36 },
            { wch: 24 },
            { wch: 12 },
            { wch: 10 },
            { wch: 10 },
            { wch: 24 },
            { wch: 24 },
            { wch: 52 },
        ];

        for (let col = 0; col < EXCEL_HEADERS.length; col += 1) {
            const addr = XLSX.utils.encode_cell({ r: 0, c: col });
            if (worksheet[addr]) {
                worksheet[addr].s = {
                    font: { bold: true, color: { rgb: "FFFFFF" } },
                    fill: { fgColor: { rgb: "0F172A" } },
                    alignment: { horizontal: "left", vertical: "center" },
                };
            }
        }

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Products");

        // Packings get a sheet of their own so Sync / Import (first sheet only) never treats them as new products.
        const packRows = items.flatMap((product) =>
            getPackPages(product.packVariants).map(({ pack }) => [
                product.name,
                pack.label,
                pack.name?.trim() || `${product.name} (${pack.label})`,
                product.category,
                Number(pack.price ?? product.price) || 0,
                Number(pack.stock ?? product.stock) || 0,
                SITE_ORIGIN + getPackPath(product, pack),
            ])
        );
        if (packRows.length) {
            const packSheet = XLSX.utils.aoa_to_sheet([
                ["Main Product", "Pack Size", "Packing Name", "Category", "Price", "Stock", "Page"],
                ...packRows,
            ]);
            packSheet["!cols"] = [{ wch: 36 }, { wch: 12 }, { wch: 40 }, { wch: 24 }, { wch: 10 }, { wch: 10 }, { wch: 60 }];
            for (let col = 0; col < 7; col += 1) {
                const addr = XLSX.utils.encode_cell({ r: 0, c: col });
                if (packSheet[addr]) {
                    packSheet[addr].s = {
                        font: { bold: true, color: { rgb: "FFFFFF" } },
                        fill: { fgColor: { rgb: "0F172A" } },
                        alignment: { horizontal: "left", vertical: "center" },
                    };
                }
            }
            XLSX.utils.book_append_sheet(workbook, packSheet, "Packings");
        }
        XLSX.writeFile(workbook, fileName);
    };

    const fetchAllProducts = async () => {
        const response = await fetch("/api/products?limit=500");
        if (!response.ok) throw new Error("Failed to fetch products for export");
        const data = await response.json();

        if (Array.isArray(data)) return data as Product[];
        if (Array.isArray(data?.products)) return data.products as Product[];
        return [];
    };

    const handleExport = async (mode: ExportMode) => {
        try {
            let source: Product[] = [];
            let label = "all";

            if (mode === "all") {
                source = await fetchAllProducts();
            }

            if (mode === "visible") {
                source = displayedProducts;
                label = "visible";
            }

            if (mode === "selected") {
                source = displayedProducts.filter((product) => selectedIds.includes(product._id));
                label = "selected";
            }

            if (source.length === 0) {
                toast.info("No products to export");
                return;
            }

            const date = new Date().toISOString().split("T")[0];
            exportExcelWorkbook(source, `aster_products_${label}_${date}.xlsx`);
            toast.success(`Exported ${source.length} product(s) to Excel`);
        } catch (error) {
            console.error(error);
            toast.error("Failed to export Excel workbook");
        }
    };

    const handleBulkDelete = async () => {
        if (selectedIds.length === 0) return;
        if (!window.confirm(`Are you sure you want to delete ${selectedIds.length} selected products?`)) return;

        try {
            const results = await Promise.allSettled(
                selectedIds.map((id) =>
                    fetch(`/api/products/${id}`, {
                        method: "DELETE",
                    })
                )
            );

            const successCount = results.filter(
                (result) => result.status === "fulfilled" && result.value.ok
            ).length;
            const failedCount = selectedIds.length - successCount;

            if (successCount > 0) {
                toast.success(`Deleted ${successCount} products`);
            }
            if (failedCount > 0) {
                toast.error(`${failedCount} deletions failed`);
            }

            setSelectedIds([]);
            queryClient.invalidateQueries({ queryKey: ["admin-products"] });
        } catch (error) {
            console.error(error);
            toast.error("Bulk delete failed");
        }
    };

    const handleExportQrSheet = async () => {
        const selected = displayedProducts.filter((product) =>
            selectedIds.includes(product._id)
        );
        if (!selected.length) {
            toast.info("Select one or more products first");
            return;
        }
        setExportingQrSheet(true);
        try {
            await generateQrSheetPDF(
                selected.map((p) => ({
                    id: p._id,
                    slug: p.slug,
                    name: p.name,
                    category: p.category,
                    packagingOptions: p.packagingOptions,
                }))
            );
            toast.success(`Exported A4 Carton QR Sticker Sheet (${selected.length} SKUs)`);
        } catch (error) {
            console.error(error);
            toast.error("Failed to generate A4 QR sticker sheet");
        } finally {
            setExportingQrSheet(false);
        }
    };

    const parseTokenList = (raw: unknown): string[] | undefined => {
        const text = String(raw ?? "").trim();
        if (!text) return undefined;
        return text
            .split(/\||;/)
            .map((item) => item.trim())
            .filter(Boolean);
    };

    const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setImporting(true);
        try {
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: "array" });
            const firstSheetName = workbook.SheetNames[0];
            if (!firstSheetName) throw new Error("Empty workbook");

            const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
                workbook.Sheets[firstSheetName],
                { defval: "" }
            );

            const normalizedRows = rawRows
                .map((raw) => {
                    const entry: Record<string, unknown> = {};
                    Object.entries(raw).forEach(([k, v]) => {
                        entry[k.trim().toLowerCase()] = v;
                    });

                    const name = String(entry["name"] ?? entry["product"] ?? "").trim();
                    if (!name) return null;

                    const idVal = String(entry["id"] ?? entry["_id"] ?? "").trim();
                    const slugVal = String(entry["slug"] ?? "").trim();
                    const categoryVal = String(entry["category"] ?? "").trim();
                    const descVal = String(entry["description"] ?? "").trim();
                    const rawPrice = entry["price"];
                    const rawStock = entry["stock"];
                    const rawFeatured = entry["featured"];

                    const parsedPrice =
                        rawPrice === "" || rawPrice === undefined ? undefined : Number(rawPrice);
                    const parsedStock =
                        rawStock === "" || rawStock === undefined ? undefined : Math.trunc(Number(rawStock));
                    const featuredToken = String(rawFeatured ?? "").trim().toLowerCase();
                    const parsedFeatured =
                        featuredToken === ""
                            ? undefined
                            : ["yes", "true", "1", "y"].includes(featuredToken);

                    return {
                        ...(idVal ? { id: idVal } : {}),
                        ...(slugVal ? { slug: slugVal } : {}),
                        name,
                        ...(categoryVal ? { category: categoryVal } : {}),
                        ...(parsedPrice !== undefined && !Number.isNaN(parsedPrice) && parsedPrice >= 0
                            ? { price: parsedPrice }
                            : {}),
                        ...(parsedStock !== undefined && !Number.isNaN(parsedStock) && parsedStock >= 0
                            ? { stock: parsedStock }
                            : {}),
                        ...(parsedFeatured !== undefined ? { featured: parsedFeatured } : {}),
                        ...(parseTokenList(entry["strengths"] ?? entry["strengthvariants"])
                            ? { strengthVariants: parseTokenList(entry["strengths"] ?? entry["strengthvariants"]) }
                            : {}),
                        ...(parseTokenList(entry["pack sizes"] ?? entry["packagingoptions"])
                            ? { packagingOptions: parseTokenList(entry["pack sizes"] ?? entry["packagingoptions"]) }
                            : {}),
                        ...(descVal ? { description: descVal } : {}),
                    };
                })
                .filter((row): row is NonNullable<typeof row> => row !== null);

            if (normalizedRows.length === 0) {
                throw new Error("No valid product rows found in sheet");
            }

            const syncResponse = await fetch("/api/admin/products/bulk-sync", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rows: normalizedRows }),
            });

            if (!syncResponse.ok) {
                throw new Error("Bulk sync request failed");
            }

            const syncResult = (await syncResponse.json()) as {
                updatedCount: number;
                unmatched: Array<{
                    name: string;
                    category?: string;
                    price?: number;
                    stock?: number;
                    featured?: boolean;
                    description?: string;
                    strengthVariants?: string[];
                    packagingOptions?: string[];
                }>;
            };

            let createdCount = 0;
            if (syncResult.unmatched && syncResult.unmatched.length > 0) {
                const newPayloads = syncResult.unmatched.map((item) => ({
                    name: item.name,
                    category: item.category || "Uncategorized",
                    price: item.price ?? 0,
                    stock: item.stock ?? 0,
                    featured: item.featured ?? false,
                    description: item.description || `${item.name} pharmaceutical formulation.`,
                    strengthVariants: item.strengthVariants || [],
                    packagingOptions: item.packagingOptions || [],
                    images: ["/placeholder.svg"],
                }));

                const createResponse = await fetch("/api/products", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(newPayloads),
                });

                if (createResponse.ok) {
                    createdCount = newPayloads.length;
                }
            }

            toast.success(
                `Bulk sync complete: ${syncResult.updatedCount} updated${
                    createdCount > 0 ? `, ${createdCount} new created` : ""
                }.`
            );
            queryClient.invalidateQueries({ queryKey: ["admin-products"] });
        } catch (error) {
            console.error(error);
            toast.error("Failed to import Excel/CSV. Include Name, Price, Stock columns.");
        } finally {
            setImporting(false);
            event.target.value = "";
        }
    };


    return (
        <div
            className="min-h-screen flex flex-col bg-background"
        >

            <Navbar />

            <main id="main-content" className="flex-grow pt-32 pb-12 px-4 sm:px-6 lg:px-8">
                <div className="container mx-auto max-w-7xl">
                    <div className="glass-card p-4 sm:p-6 md:p-8 hover:scale-[1.001] transition-all duration-500 animate-enter">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 md:mb-8">
                            <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
                                Product <span className="text-pulse-500">Management</span>
                            </h1>
                            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 flex-wrap">
                                <Button
                                    variant="outline"
                                    className="flex items-center justify-center gap-2 w-full sm:w-auto"
                                    onClick={() => router.push("/admin/dashboard")}
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                    <span className="hidden sm:inline">Back to Dashboard</span>
                                    <span className="sm:hidden">Dashboard</span>
                                </Button>
                                <Link href="/admin/messages" className="w-full sm:w-auto">
                                    <Button variant="outline" className="flex items-center justify-center gap-2 w-full">
                                        <MessageSquare className="h-4 w-4" />
                                        <span className="hidden sm:inline">View Messages</span>
                                        <span className="sm:hidden">Messages</span>
                                    </Button>
                                </Link>
                                <AdminProductForm
                                    triggerClassName={cn(buttonVariants(), "button-primary flex items-center justify-center gap-2 w-full sm:w-auto")}
                                    trigger={
                                        <>
                                            <Plus className="h-4 w-4" />
                                            <span className="hidden sm:inline">Add Product</span>
                                            <span className="sm:hidden">Add</span>
                                        </>
                                    }

                                />
                                <Button
                                    variant="outline"
                                    onClick={() => refetch()}
                                    className="gap-2"
                                    disabled={isFetching}
                                    title="Refresh"
                                >
                                    <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
                                    Refresh
                                </Button>
                                <Button variant="outline" onClick={() => handleExport("visible")} className="gap-2 hidden md:flex">
                                    <FileSpreadsheet className="h-4 w-4" />
                                    Export Excel
                                </Button>
                                <Button variant="outline" onClick={() => handleExport("all")} className="gap-2 hidden md:flex">
                                    <Download className="h-4 w-4" />
                                    Export All (.xlsx)
                                </Button>
                                <div className="relative">
                                    <input
                                        type="file"
                                        accept=".xlsx,.xls,.csv"
                                        onChange={handleImport}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                        disabled={importing}
                                    />
                                    <Button
                                        variant="outline"
                                        className="gap-2"
                                        disabled={importing}
                                        title="Bulk Sync or Import Excel / CSV"
                                    >
                                        {importing ? <div className="w-4 h-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Upload className="h-4 w-4" />}
                                        Sync / Import
                                    </Button>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground mb-4">
                            <span>Last updated: {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleString("en-IN") : "--"}</span>
                            <span>Selected: {selectedIds.length}</span>
                        </div>

                        <div className="mb-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
                            <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 animate-enter-delayed">
                                <p className="text-[11px] uppercase tracking-wide text-primary">Visible</p>
                                <p className="text-2xl font-bold text-foreground">{metrics.total}</p>
                            </div>
                            <div className="rounded-xl border border-border bg-card/70 px-4 py-3 animate-enter-delayed-2">
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Featured</p>
                                <p className="text-2xl font-bold text-foreground">{metrics.featured}</p>
                            </div>
                            <div className="rounded-xl border border-border bg-card/70 px-4 py-3 animate-enter-delayed-3">
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Low Stock</p>
                                <p className="text-2xl font-bold text-foreground">{metrics.lowStock}</p>
                            </div>
                            <div className="rounded-xl border border-border bg-card/70 px-4 py-3 animate-enter-delayed-4">
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Out Of Stock</p>
                                <p className="text-2xl font-bold text-foreground">{metrics.outOfStock}</p>
                            </div>
                        </div>

                        <div className="mb-6 rounded-xl border border-border bg-muted/40 p-4 flex flex-col gap-3">
                            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                Product Controls
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
                                <div className="relative xl:col-span-2">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search name, category, description"
                                        className="pl-9"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                    />
                                </div>
                                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Category" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Categories</SelectItem>
                                        {categories.map((category) => (
                                            <SelectItem key={category} value={category}>{category}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select value={stockFilter} onValueChange={(value) => setStockFilter(value as StockFilter)}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Stock" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Stock</SelectItem>
                                        <SelectItem value="in">In Stock</SelectItem>
                                        <SelectItem value="low">Low Stock (&lt;10)</SelectItem>
                                        <SelectItem value="out">Out of Stock</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Select value={sortBy} onValueChange={(value) => setSortBy(value as SortBy)}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Sort" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="name-asc">Name A-Z</SelectItem>
                                        <SelectItem value="name-desc">Name Z-A</SelectItem>
                                        <SelectItem value="price-asc">Price Low-High</SelectItem>
                                        <SelectItem value="price-desc">Price High-Low</SelectItem>
                                        <SelectItem value="stock-asc">Stock Low-High</SelectItem>
                                        <SelectItem value="stock-desc">Stock High-Low</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Select
                                        value={String(limit)}
                                        onValueChange={(value) => {
                                            setLimit(parseInt(value));
                                            setPage(1);
                                        }}
                                    >
                                        <SelectTrigger className="w-[120px]">
                                            <SelectValue placeholder="Page size" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="10">10 / page</SelectItem>
                                            <SelectItem value="20">20 / page</SelectItem>
                                            <SelectItem value="50">50 / page</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Button variant="outline" onClick={handleResetFilters}>Reset Filters</Button>
                                </div>

                                {selectedIds.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            variant="outline"
                                            onClick={handleExportQrSheet}
                                            disabled={exportingQrSheet}
                                            className="gap-1.5"
                                        >
                                            {exportingQrSheet ? (
                                                <div className="w-3.5 h-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                            ) : (
                                                <QrCode className="h-4 w-4" />
                                            )}
                                            Export QR Sheet (PDF)
                                        </Button>
                                        <Button variant="outline" onClick={() => handleExport("selected")}>Export Selected</Button>
                                        <Button variant="destructive" onClick={handleBulkDelete}>Delete Selected</Button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {isLoading ? (
                            <div className="text-center py-12 text-muted-foreground">Loading products...</div>
                        ) : displayedProducts.length > 0 ? (
                            <div className="rounded-lg overflow-x-auto glass-card border border-border/40">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="border-b border-border/60 hover:bg-accent/40">
                                            <TableHead className="w-[40px]">
                                                <Checkbox
                                                    checked={selectedIds.length === displayedProducts.length && displayedProducts.length > 0}
                                                    onCheckedChange={handleSelectAll}
                                                />
                                            </TableHead>
                                            <TableHead className="text-foreground font-semibold">Image</TableHead>
                                            <TableHead className="text-foreground font-semibold">Name</TableHead>
                                            <TableHead className="text-foreground font-semibold hidden md:table-cell">Category</TableHead>
                                            <TableHead className="text-foreground font-semibold">Price</TableHead>
                                            <TableHead className="text-foreground font-semibold hidden lg:table-cell">Stock</TableHead>
                                            <TableHead className="text-foreground font-semibold text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {displayedProducts.map((product, index) => (
                                            <Fragment key={product._id}>
                                            <TableRow
                                                className="border-b border-border/40 hover:bg-accent/30 transition-colors animate-row-enter"
                                                style={{ animationDelay: `${Math.min(index * 35, 350)}ms` }}
                                            >
                                                <TableCell>
                                                    <Checkbox
                                                        checked={selectedIds.includes(product._id)}
                                                        onCheckedChange={(checked) => handleSelectOne(checked, product._id)}
                                                    />
                                                </TableCell>
                                                <TableCell>
                                                    <Image
                                                        src={product.images?.[0] || "/placeholder.svg"}
                                                        alt={product.name}
                                                        width={64}
                                                        height={64}
                                                        className="w-12 h-12 sm:w-16 sm:h-16 object-cover rounded"
                                                    />
                                                </TableCell>
                                                <TableCell className="text-foreground font-medium">
                                                    <div className="min-w-[100px] max-w-[150px] sm:max-w-none">
                                                        {product.name}
                                                    </div>
                                                    <div className="mt-1 flex items-center gap-2">
                                                        {product.featured && (
                                                            <Badge variant="secondary" className="text-[10px] uppercase">Featured</Badge>
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground mt-1 md:hidden">
                                                        {product.category}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-foreground hidden md:table-cell">{product.category}</TableCell>
                                                <TableCell className="text-foreground whitespace-nowrap">₹{product.price}</TableCell>
                                                <TableCell className="text-foreground hidden lg:table-cell">
                                                    {product.stock <= 0 ? (
                                                        <Badge variant="destructive" className="inline-flex items-center gap-1">
                                                            <AlertTriangle className="h-3 w-3" />
                                                            Out
                                                        </Badge>
                                                    ) : product.stock < 10 ? (
                                                        <Badge variant="secondary" className="inline-flex items-center gap-1 bg-primary/15 text-primary hover:bg-primary/15">
                                                            <AlertTriangle className="h-3 w-3" />
                                                            Low ({product.stock})
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline" className="inline-flex items-center gap-1">
                                                            <PackageCheck className="h-3 w-3" />
                                                            {product.stock}
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex justify-end gap-1 sm:gap-2">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            title="Print Carton QR Code"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setQrProduct(product);
                                                            }}
                                                            className="text-muted-foreground hover:text-foreground min-w-[44px] min-h-[44px]"
                                                        >
                                                            <QrCode className="h-4 w-4" />
                                                        </Button>
                                                        <AdminProductForm
                                                            product={product}
                                                            triggerClassName="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground text-primary hover:text-primary min-w-[44px] min-h-[44px] h-10 w-10"
                                                            trigger={<Pencil className="h-4 w-4" />}
                                                        />
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (window.confirm(`Are you sure you want to delete "${product.name}"?`)) {
                                                                    deleteMutation.mutate(product._id);
                                                                }
                                                            }}
                                                            disabled={deleteMutation.isPending}
                                                            className="text-destructive hover:text-destructive hover:bg-destructive/10 min-w-[44px] min-h-[44px]"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                            {packRowsFor(product).map(({ pack, index: packIndex, slug }) => {
                                                const packName = pack.name?.trim() || `${product.name} (${pack.label})`;
                                                const packPrice = pack.price ?? product.price;
                                                const packStock = pack.stock ?? product.stock;
                                                return (
                                                    <TableRow
                                                        key={`${product._id}-${slug}`}
                                                        className="border-b border-border/40 bg-secondary/30 hover:bg-accent/30 transition-colors"
                                                    >
                                                        <TableCell />
                                                        <TableCell>
                                                            <Image
                                                                src={pack.images?.[0] || product.images?.[0] || "/placeholder.svg"}
                                                                alt={packName}
                                                                width={64}
                                                                height={64}
                                                                className="w-12 h-12 sm:w-16 sm:h-16 object-cover rounded"
                                                            />
                                                        </TableCell>
                                                        <TableCell className="text-foreground font-medium">
                                                            <div className="min-w-[100px] max-w-[150px] sm:max-w-none">{packName}</div>
                                                            <div className="mt-1 flex flex-wrap items-center gap-2">
                                                                <Badge variant="outline" className="text-[10px] font-normal">
                                                                    Packing {pack.label} of {product.name}
                                                                </Badge>
                                                            </div>
                                                            <div className="text-xs text-muted-foreground mt-1 md:hidden">{product.category}</div>
                                                        </TableCell>
                                                        <TableCell className="text-foreground hidden md:table-cell">{product.category}</TableCell>
                                                        <TableCell className="text-foreground whitespace-nowrap">₹{packPrice}</TableCell>
                                                        <TableCell className="text-foreground hidden lg:table-cell">
                                                            {packStock <= 0 ? (
                                                                <Badge variant="destructive" className="inline-flex items-center gap-1">
                                                                    <AlertTriangle className="h-3 w-3" />
                                                                    Out
                                                                </Badge>
                                                            ) : packStock < 10 ? (
                                                                <Badge variant="secondary" className="inline-flex items-center gap-1 bg-primary/15 text-primary hover:bg-primary/15">
                                                                    <AlertTriangle className="h-3 w-3" />
                                                                    Low ({packStock})
                                                                </Badge>
                                                            ) : (
                                                                <Badge variant="outline" className="inline-flex items-center gap-1">
                                                                    <PackageCheck className="h-3 w-3" />
                                                                    {packStock}
                                                                </Badge>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <div className="flex justify-end gap-1 sm:gap-2">
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    title="Print Carton QR Code"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setQrProduct({ ...product, name: packName, path: getPackPath(product, pack) });
                                                                    }}
                                                                    className="text-muted-foreground hover:text-foreground min-w-[44px] min-h-[44px]"
                                                                >
                                                                    <QrCode className="h-4 w-4" />
                                                                </Button>
                                                                <AdminProductForm
                                                                    product={product}
                                                                    initialPackIndex={packIndex}
                                                                    triggerClassName="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground text-primary hover:text-primary min-w-[44px] min-h-[44px] h-10 w-10"
                                                                    trigger={<Pencil className="h-4 w-4" />}
                                                                />
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    title="Remove this packing"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        if (window.confirm(`Remove the ${pack.label} packing from "${product.name}"? The product itself stays.`)) {
                                                                            deletePackMutation.mutate({ product, index: packIndex });
                                                                        }
                                                                    }}
                                                                    disabled={deletePackMutation.isPending}
                                                                    className="text-destructive hover:text-destructive hover:bg-destructive/10 min-w-[44px] min-h-[44px]"
                                                                >
                                                                    <Trash2 className="h-4 w-4" />
                                                                </Button>
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                            </Fragment>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <div className="text-center py-12 glass-card rounded-lg">
                                <p className="text-muted-foreground text-lg">No products match current filters</p>
                                <Button className="mt-4" variant="outline" onClick={handleResetFilters}>Reset Filters</Button>
                            </div>
                        )}

                        {/* Pagination Controls */}
                        {pagination && pagination.pages > 1 && (
                            <div className="flex items-center justify-between mt-6 pt-4 border-t border-border/60">
                                <div className="text-sm text-muted-foreground">
                                    Showing <span className="font-medium">{(page - 1) * limit + 1}</span> to <span className="font-medium">{Math.min(page * limit, pagination.total)}</span> of <span className="font-medium">{pagination.total}</span> products
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setPage(p => Math.max(1, p - 1))}
                                        disabled={page === 1}
                                        className="h-8 w-8 p-0"
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                    </Button>
                                    <div className="flex items-center gap-1">
                                        {Array.from({ length: Math.min(5, pagination.pages) }, (_, i) => {
                                            // Simple logic to show current page surroundings
                                            let p = i + 1;
                                            if (pagination.pages > 5 && page > 3) {
                                                p = page - 2 + i;
                                                if (p > pagination.pages) p -= (p - pagination.pages);
                                            }
                                            return (
                                                <Button
                                                    key={p}
                                                    variant={page === p ? "default" : "ghost"}
                                                    size="sm"
                                                    onClick={() => setPage(p)}
                                                    className={`h-8 w-8 p-0 ${page === p ? "bg-pulse-500 hover:bg-pulse-600" : ""}`}
                                                >
                                                    {p}
                                                </Button>
                                            );
                                        })}
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setPage(p => Math.min(pagination.pages, p + 1))}
                                        disabled={page === pagination.pages}
                                        className="h-8 w-8 p-0"
                                    >
                                        <ChevronRight className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            <MorphingDialog
                open={Boolean(qrProduct)}
                onOpenChange={(open) => !open && setQrProduct(null)}
                transition={{ type: "spring", bounce: 0.05, duration: 0.25 }}
            >
                <MorphingDialogContainer>
                    <MorphingDialogContent className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-background/95 backdrop-blur-xl p-6 shadow-2xl space-y-4">
                        <MorphingDialogClose className="top-4 right-4 text-muted-foreground hover:text-foreground" />
                        <div className="space-y-1.5 pr-6">
                            <MorphingDialogTitle className="text-lg font-semibold leading-none tracking-tight text-foreground">
                                Carton QR Code
                            </MorphingDialogTitle>
                            <MorphingDialogDescription className="text-sm text-muted-foreground">
                                Print on outer cartons &amp; ampoule trays to link directly to the verified product page.
                            </MorphingDialogDescription>
                        </div>
                        {qrProduct && (
                            <div className="space-y-4">
                                <div className="rounded-lg border border-border bg-muted/40 p-3">
                                    <p className="text-sm font-semibold text-foreground">{qrProduct.name}</p>
                                    <p className="text-xs font-mono text-muted-foreground break-all mt-1">
                                        {`${SITE_ORIGIN}${getProductPath(qrProduct)}`}
                                    </p>
                                </div>
                                <div className="flex items-center justify-center rounded-xl border border-border bg-white p-5">
                                    {qrLoading ? (
                                        <div className="h-56 w-56 flex items-center justify-center text-xs text-slate-500">
                                            Rendering branded QR…
                                        </div>
                                    ) : qrPreviewUrl ? (
                                        <Image
                                            src={qrPreviewUrl}
                                            alt={`QR code for ${qrProduct.name}`}
                                            width={224}
                                            height={224}
                                            unoptimized
                                            className="h-56 w-56 object-contain"
                                        />
                                    ) : null}
                                </div>
                                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                                    <div className="flex gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={async () => {
                                                const link = `${SITE_ORIGIN}${getProductPath(qrProduct)}`;
                                                await navigator.clipboard.writeText(link);
                                                toast.success("Product link copied");
                                            }}
                                        >
                                            <Copy className="h-3.5 w-3.5 mr-1.5" />
                                            Copy URL
                                        </Button>
                                        <Link
                                            href={getProductPath(qrProduct)}
                                            target="_blank"
                                            className={buttonVariants({ variant: "outline", size: "sm" })}
                                        >
                                            <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                                            Open
                                        </Link>
                                    </div>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="button-primary"
                                        onClick={async () => {
                                            const link = `${SITE_ORIGIN}${getProductPath(qrProduct)}`;
                                            const slugName = (qrProduct.slug || qrProduct.name)
                                                .toLowerCase()
                                                .replace(/[^a-z0-9]+/g, "-");
                                            await downloadQrCode(link, `aster-carton-qr-${slugName}.png`, {
                                                size: 1024,
                                            });
                                            toast.success("Downloaded high-res 1024px carton QR PNG");
                                        }}
                                    >
                                        <Download className="h-3.5 w-3.5 mr-1.5" />
                                        Download Print PNG
                                    </Button>
                                </div>
                            </div>
                        )}
                    </MorphingDialogContent>
                </MorphingDialogContainer>
            </MorphingDialog>

            <Footer />

            <style jsx>{`
                .animate-enter {
                    animation: fade-up 0.35s ease-out both;
                }

                .animate-enter-delayed {
                    animation: fade-up 0.35s ease-out 0.05s both;
                }

                .animate-enter-delayed-2 {
                    animation: fade-up 0.35s ease-out 0.1s both;
                }

                .animate-enter-delayed-3 {
                    animation: fade-up 0.35s ease-out 0.15s both;
                }

                .animate-enter-delayed-4 {
                    animation: fade-up 0.35s ease-out 0.2s both;
                }

                .animate-row-enter {
                    opacity: 0;
                    transform: translateY(6px);
                    animation: row-up 0.28s ease forwards;
                }

                @keyframes fade-up {
                    from {
                        opacity: 0;
                        transform: translateY(8px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }

                @keyframes row-up {
                    from {
                        opacity: 0;
                        transform: translateY(6px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
            `}</style>
        </div>
    );
};

export default AdminProductsContent;
