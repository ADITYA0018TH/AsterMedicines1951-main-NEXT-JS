"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import XLSX from "xlsx-js-style";
import { toast } from "sonner";
import {
    AlertTriangle,
    ArrowLeft,
    Ban,
    CheckCircle,
    ClipboardList,
    Download,
    ImageIcon,
    Plus,
    RefreshCw,
    RotateCcw,
    Save,
    Search,
    Trash2,
    Truck,
    Users,
    X,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { buildPartyMatrix, buildPartyMatrixSheet, writeWorkbookWithFrozenFirstSheet } from "@/lib/orderExport";

// ---------- types ----------

const STATUSES = ["Review Pending", "Rate Approval Pending", "Approved", "Rejected", "Dispatched"] as const;
type OrderStatus = (typeof STATUSES)[number];
type ItemFlag = "unmatched" | "low-confidence" | "below-approved-rate" | "no-rate" | "no-qty";

interface OrderItem {
    rawName: string;
    productId?: string;
    productName?: string;
    matchScore: number;
    qty: number;
    rate?: number;
    approvedRate?: number;
    amount: number;
    flags: ItemFlag[];
}

interface Order {
    _id: string;
    orderNumber: string;
    partyId?: string;
    partyName: string;
    mobileNumber?: string;
    source: "manual" | "whatsapp";
    extractedBy: "rules" | "gemini" | "claude" | "manual";
    rawText?: string;
    hasImage: boolean;
    imageUrl?: string;
    items: OrderItem[];
    totalQty: number;
    totalAmount: number;
    status: OrderStatus;
    possibleDuplicateOf?: string;
    notes?: string;
    approvedBy?: string;
    approvedAt?: string;
    createdAt: string;
}

interface OrdersResponse {
    orders: Order[];
    statusCounts: Array<{ _id: OrderStatus; count: number; value: number }>;
    pagination: { total: number; page: number; limit: number; pages: number };
}

interface ProductOption {
    id: string;
    name: string;
    price?: number;
}

interface PartyOption {
    _id: string;
    name: string;
    mobileNumber: string;
    city?: string;
    approvedRates: Array<{ productId: string; productName: string; rate: number }>;
}

interface MetaResponse {
    products: ProductOption[];
    parties: PartyOption[];
    aiEnabled: boolean;
    aiProvider: "claude" | "gemini" | null;
    canApproveRates: boolean;
    mdApprovalOn: boolean;
    autoApprove: boolean;
}

interface EditableItem {
    key: string;
    rawName: string;
    productId: string;
    qty: string;
    rate: string;
}

// ---------- helpers ----------

const FLAG_LABELS: Record<ItemFlag, string> = {
    unmatched: "No product match",
    "low-confidence": "Check product",
    "below-approved-rate": "Below approved rate",
    "no-rate": "No rate",
    "no-qty": "No qty",
};

const BLOCKING: ItemFlag[] = ["unmatched", "low-confidence", "no-qty"];

const STATUS_STYLES: Record<OrderStatus, string> = {
    "Review Pending": "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
    "Rate Approval Pending": "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300",
    Approved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
    Rejected: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
    Dispatched: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
};

const SELECT_CLASS =
    "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const inr = (n: number | undefined) =>
    n === undefined || n === null ? "–" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

let keySeq = 0;
const newKey = () => `row-${++keySeq}`;

function toEditable(items: OrderItem[]): EditableItem[] {
    return items.map((i) => ({
        key: newKey(),
        rawName: i.rawName,
        productId: i.productId || "",
        qty: i.qty ? String(i.qty) : "",
        rate: i.rate !== undefined && i.rate !== null ? String(i.rate) : "",
    }));
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
    const res = await fetch(url, {
        ...init,
        headers: init?.body ? { "Content-Type": "application/json", ...init?.headers } : init?.headers,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
        const blockers: string[] | undefined = json?.blockers;
        throw new Error([json?.message || `Request failed (${res.status})`, ...(blockers ?? [])].join("\n"));
    }
    return json as T;
}

function readFileAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

function boldHeader(ws: XLSX.WorkSheet) {
    const range = XLSX.utils.decode_range(ws["!ref"] || "A1:A1");
    for (let c = range.s.c; c <= range.e.c; ++c) {
        const cell = ws[XLSX.utils.encode_cell({ r: 0, c })];
        if (cell) cell.s = { font: { bold: true }, fill: { fgColor: { rgb: "E8F5E9" } } };
    }
}

// ---------- component ----------

const AdminOrdersContent = () => {
    const router = useRouter();
    const queryClient = useQueryClient();

    // filters
    const [statusFilter, setStatusFilter] = useState<"All" | OrderStatus>("All");
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [page, setPage] = useState(1);
    const limit = 50;

    useEffect(() => {
        const t = setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 350);
        return () => clearTimeout(t);
    }, [search]);

    // new order form
    const [showForm, setShowForm] = useState(true);
    const [formPartyId, setFormPartyId] = useState("");
    const [formPartyName, setFormPartyName] = useState("");
    const [formMobile, setFormMobile] = useState("");
    const [formText, setFormText] = useState("");
    const [formNotes, setFormNotes] = useState("");
    const [formImage, setFormImage] = useState<File | null>(null);

    // detail sheet
    const [selected, setSelected] = useState<Order | null>(null);
    const [editItems, setEditItems] = useState<EditableItem[]>([]);
    const [editPartyId, setEditPartyId] = useState("");
    const [editNotes, setEditNotes] = useState("");

    // parties sheet
    const [partiesOpen, setPartiesOpen] = useState(false);

    const { data: meta } = useQuery({
        queryKey: ["admin-orders-meta"],
        queryFn: () => api<MetaResponse>("/api/admin/orders/meta"),
        staleTime: 60_000,
    });
    const products = useMemo(() => meta?.products ?? [], [meta]);
    const parties = useMemo(() => meta?.parties ?? [], [meta]);
    const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

    const filterParams = useMemo(() => {
        const p = new URLSearchParams({ status: statusFilter, search: debouncedSearch });
        if (from) p.set("from", from);
        if (to) p.set("to", to);
        return p;
    }, [statusFilter, debouncedSearch, from, to]);

    const { data, isLoading, isFetching, refetch, error } = useQuery({
        queryKey: ["admin-orders", filterParams.toString(), page],
        queryFn: () => {
            const p = new URLSearchParams(filterParams);
            p.set("page", String(page));
            p.set("limit", String(limit));
            return api<OrdersResponse>(`/api/admin/orders?${p}`);
        },
        refetchInterval: 60_000,
    });

    const orders = data?.orders ?? [];
    const counts = useMemo(() => {
        const map = new Map<string, { count: number; value: number }>();
        for (const s of data?.statusCounts ?? []) map.set(s._id, { count: s.count, value: s.value });
        return map;
    }, [data]);
    const allCount = Array.from(counts.values()).reduce((sum, c) => sum + c.count, 0);

    const openOrder = (order: Order) => {
        setSelected(order);
        setEditItems(toEditable(order.items));
        setEditPartyId(order.partyId || "");
        setEditNotes(order.notes || "");
    };

    const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-orders"] });

    // ---------- mutations ----------

    const createOrder = useMutation({
        mutationFn: async () => {
            const body: Record<string, unknown> = {
                text: formText.trim() || undefined,
                notes: formNotes.trim() || undefined,
            };
            if (formPartyId) body.partyId = formPartyId;
            else {
                body.partyName = formPartyName.trim() || undefined;
                body.mobileNumber = formMobile.trim() || undefined;
            }
            if (formImage) {
                // Vercel caps request bodies at 4.5 MB and base64 adds ~33%.
                if (formImage.size > 3 * 1024 * 1024) throw new Error("Photo too large (max 3 MB). Send it as a WhatsApp photo, not a document, to shrink it.");
                body.imageBase64 = await readFileAsBase64(formImage);
                body.imageMimeType = formImage.type || "image/jpeg";
            }
            return api<{ order: Order }>("/api/admin/orders", { method: "POST", body: JSON.stringify(body) });
        },
        onSuccess: ({ order }) => {
            toast.success(`Order ${order.orderNumber} saved · ${order.status}`);
            setFormText("");
            setFormNotes("");
            setFormImage(null);
            invalidate();
            if (order.status !== "Approved") openOrder(order);
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const updateOrder = useMutation({
        mutationFn: (payload: { id: string; body: Record<string, unknown> }) =>
            api<{ order: Order }>(`/api/admin/orders/${payload.id}`, {
                method: "PATCH",
                body: JSON.stringify(payload.body),
            }),
        onSuccess: ({ order }) => {
            toast.success(`${order.orderNumber}: ${order.status}`);
            openOrder(order);
            invalidate();
        },
        onError: (e: Error) => toast.error(e.message, { duration: 8000 }),
    });

    const deleteOrder = useMutation({
        mutationFn: (id: string) => api(`/api/admin/orders/${id}`, { method: "DELETE" }),
        onSuccess: () => {
            toast.success("Order deleted");
            setSelected(null);
            invalidate();
        },
        onError: (e: Error) => toast.error(e.message),
    });

    // ---------- edit helpers ----------

    const editedItemsPayload = () => {
        const rows = editItems.filter((r) => r.rawName.trim() || r.productId);
        return rows.map((r) => {
            const qty = Number(r.qty);
            const rate = r.rate.trim() === "" ? undefined : Number(r.rate);
            return {
                rawName: r.rawName.trim() || productById.get(r.productId)?.name || "Item",
                productId: r.productId || undefined,
                qty: Number.isFinite(qty) && qty > 0 ? qty : 0,
                rate: rate !== undefined && Number.isFinite(rate) && rate >= 0 ? rate : undefined,
            };
        });
    };

    const isDirty = useMemo(() => {
        if (!selected) return false;
        const strip = (rows: EditableItem[]) => rows.map((r) => [r.rawName, r.productId, r.qty, r.rate]);
        const original = JSON.stringify(strip(toEditable(selected.items)));
        const current = JSON.stringify(strip(editItems));
        return (
            original !== current ||
            (selected.partyId || "") !== editPartyId ||
            (selected.notes || "") !== editNotes
        );
    }, [selected, editItems, editPartyId, editNotes]);

    const saveEdits = (action?: "approve" | "reject" | "dispatch" | "reopen") => {
        if (!selected) return;
        const body: Record<string, unknown> = {};
        if (isDirty) {
            body.items = editedItemsPayload();
            if ((selected.partyId || "") !== editPartyId) body.partyId = editPartyId || null;
            if ((selected.notes || "") !== editNotes) body.notes = editNotes;
        }
        if (action) body.action = action;
        if (Object.keys(body).length === 0) return;
        updateOrder.mutate({ id: selected._id, body });
    };

    const updateRow = (key: string, patch: Partial<EditableItem>) =>
        setEditItems((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

    // ---------- export ----------

    const [exporting, setExporting] = useState(false);
    const handleExport = async () => {
        setExporting(true);
        try {
            const p = new URLSearchParams(filterParams);
            p.set("limit", "500");
            p.set("page", "1");
            const res = await api<OrdersResponse>(`/api/admin/orders?${p}`);
            if (res.orders.length === 0) {
                toast.info("No orders to export for these filters");
                return;
            }
            if (res.pagination.total > 500) toast.warning("Only the latest 500 orders were exported. Narrow the dates.");

            const orderRows = res.orders.map((o) => ({
                "Order No": o.orderNumber,
                Date: format(new Date(o.createdAt), "dd-MM-yyyy HH:mm"),
                Party: o.partyName,
                Mobile: o.mobileNumber || "",
                Items: o.items.length,
                "Total Qty": o.totalQty,
                "Total Amount": o.totalAmount,
                Status: o.status,
                Source: o.source,
                "Read By": o.extractedBy,
                Photo: o.hasImage ? "Yes" : "No",
                "Approved By": o.approvedBy || "",
                "Approved At": o.approvedAt ? format(new Date(o.approvedAt), "dd-MM-yyyy HH:mm") : "",
                Notes: o.notes || "",
            }));
            const itemRows = res.orders.flatMap((o) =>
                o.items.map((i, idx) => ({
                    "Order No": o.orderNumber,
                    Date: format(new Date(o.createdAt), "dd-MM-yyyy"),
                    Party: o.partyName,
                    "#": idx + 1,
                    "As Written": i.rawName,
                    Product: i.productName || "",
                    Qty: i.qty,
                    "Order Rate": i.rate ?? "",
                    "Approved Rate": i.approvedRate ?? "",
                    Amount: i.amount,
                    Flags: i.flags.map((f) => FLAG_LABELS[f]).join(", "),
                    Status: o.status,
                }))
            );

            const wsOrders = XLSX.utils.json_to_sheet(orderRows);
            boldHeader(wsOrders);
            wsOrders["!cols"] = [18, 17, 28, 15, 7, 10, 14, 22, 10, 9, 7, 24, 17, 40].map((wch) => ({ wch }));
            const wsItems = XLSX.utils.json_to_sheet(itemRows);
            boldHeader(wsItems);
            wsItems["!cols"] = [18, 12, 28, 5, 28, 28, 9, 11, 13, 12, 30, 22].map((wch) => ({ wch }));

            // Fresh product list, so products added or deleted since the page opened are right.
            const freshMeta = await api<MetaResponse>("/api/admin/orders/meta");
            const matrix = buildPartyMatrix(res.orders, freshMeta.products);
            const wsParty = buildPartyMatrixSheet(matrix, format(new Date(), "dd/MM/yyyy"));

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, wsParty, "Party Orders");
            XLSX.utils.book_append_sheet(wb, wsOrders, "Orders");
            XLSX.utils.book_append_sheet(wb, wsItems, "Items");
            const blob = new Blob([writeWorkbookWithFrozenFirstSheet(wb) as BlobPart], {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            });
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = `aster_orders_${format(new Date(), "yyyy-MM-dd_HH-mm")}.xlsx`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        } catch (e) {
            toast.error((e as Error).message);
        } finally {
            setExporting(false);
        }
    };

    // ---------- render ----------

    const selectedParty = parties.find((p) => p._id === editPartyId);
    const editLocked = selected?.status === "Dispatched";
    const busy = updateOrder.isPending || deleteOrder.isPending;
    // Server decides; this only hides a button the server would refuse.
    const needsMd =
        Boolean(selected) &&
        meta?.canApproveRates === false &&
        selected!.status !== "Approved" &&
        selected!.status !== "Dispatched" &&
        selected!.items.some((i) => i.flags.includes("below-approved-rate"));

    return (
        <div className="min-h-screen flex flex-col bg-background">
            <Navbar />

            <main id="main-content" className="flex-grow pt-32 pb-12 px-4 sm:px-6 lg:px-8">
                <div className="container mx-auto max-w-7xl space-y-6">
                    {/* Header */}
                    <div className="glass-card p-4 sm:p-6 md:p-8 animate-enter">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <h1 className="text-2xl sm:text-3xl font-display font-bold text-gray-900 dark:text-white">
                                    WhatsApp <span className="text-pulse-500">Orders</span>
                                </h1>
                                <p className="text-sm text-muted-foreground mt-1">
                                    Order reader: {meta?.aiEnabled ? `${meta.aiProvider === "claude" ? "Claude" : "Gemini"} AI (text + photo)` : "Rules (text only — photos need manual items)"}
                                    {meta?.autoApprove ? " · Auto-approve ON" : ""}
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button variant="outline" onClick={() => router.push("/admin/dashboard")} className="gap-2">
                                    <ArrowLeft className="h-4 w-4" /> Back
                                </Button>
                                <Button variant="outline" onClick={() => router.push("/admin/whatsapp")} className="gap-2">
                                    WhatsApp number
                                </Button>
                                <Button variant="outline" onClick={() => setPartiesOpen(true)} className="gap-2">
                                    <Users className="h-4 w-4" /> Parties ({parties.length})
                                </Button>
                                <Button variant="outline" onClick={() => refetch()} disabled={isFetching} className="gap-2">
                                    <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> Refresh
                                </Button>
                                <Button onClick={handleExport} disabled={exporting} className="button-primary gap-2">
                                    <Download className="h-4 w-4" /> {exporting ? "Exporting…" : "Export Excel"}
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* New order */}
                    <div className="glass-card p-4 sm:p-6 md:p-8">
                        <button
                            type="button"
                            className="flex w-full items-center justify-between text-left"
                            onClick={() => setShowForm((v) => !v)}
                        >
                            <h2 className="text-lg font-semibold flex items-center gap-2">
                                <Plus className="h-5 w-5" /> New order
                            </h2>
                            <span className="text-sm text-muted-foreground">{showForm ? "Hide" : "Show"}</span>
                        </button>

                        {showForm && (
                            <form
                                className="mt-4 grid gap-4 lg:grid-cols-2"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    createOrder.mutate();
                                }}
                            >
                                <div className="space-y-3">
                                    <label className="block text-sm font-medium">
                                        Party
                                        <select
                                            className={`${SELECT_CLASS} mt-1`}
                                            value={formPartyId}
                                            onChange={(e) => setFormPartyId(e.target.value)}
                                        >
                                            <option value="">— New / not in list —</option>
                                            {parties.map((p) => (
                                                <option key={p._id} value={p._id}>
                                                    {p.name} {p.city ? `· ${p.city}` : ""} ({p.mobileNumber})
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    {!formPartyId && (
                                        <div className="grid grid-cols-2 gap-3">
                                            <Input
                                                placeholder="Party name"
                                                value={formPartyName}
                                                onChange={(e) => setFormPartyName(e.target.value)}
                                                maxLength={150}
                                            />
                                            <Input
                                                placeholder="WhatsApp mobile"
                                                value={formMobile}
                                                onChange={(e) => setFormMobile(e.target.value)}
                                                inputMode="tel"
                                                maxLength={20}
                                            />
                                        </div>
                                    )}
                                    <label className="block text-sm font-medium">
                                        Order photo (optional)
                                        <Input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
                                            className="mt-1"
                                            onChange={(e) => setFormImage(e.target.files?.[0] ?? null)}
                                        />
                                    </label>
                                    {formImage && !meta?.aiEnabled && (
                                        <p className="text-xs text-amber-600 flex items-start gap-1">
                                            <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                                            No AI key set: the photo is saved but not read. Add the items yourself after saving.
                                        </p>
                                    )}
                                    <Input
                                        placeholder="Notes (optional)"
                                        value={formNotes}
                                        onChange={(e) => setFormNotes(e.target.value)}
                                        maxLength={1000}
                                    />
                                </div>
                                <div className="space-y-3">
                                    <label className="block text-sm font-medium">
                                        Order message
                                        <Textarea
                                            className="mt-1 min-h-[180px] font-mono text-sm"
                                            placeholder={"Paste the WhatsApp message, one product per line:\nPipzact 4.5g - 2000 vials @85\nA-Dexa 5000\nRandoc 2ml x 3000 rate 5"}
                                            value={formText}
                                            onChange={(e) => setFormText(e.target.value)}
                                            maxLength={10000}
                                        />
                                    </label>
                                    <Button
                                        type="submit"
                                        className="button-primary w-full gap-2"
                                        disabled={createOrder.isPending || (!formText.trim() && !formImage)}
                                    >
                                        <ClipboardList className="h-4 w-4" />
                                        {createOrder.isPending ? "Reading order…" : "Read & save order"}
                                    </Button>
                                </div>
                            </form>
                        )}
                    </div>

                    {/* Orders list */}
                    <div className="glass-card p-4 sm:p-6 md:p-8">
                        <div className="flex flex-wrap gap-2 mb-4">
                            {(["All", ...STATUSES] as const).map((s) => {
                                const c = s === "All" ? allCount : counts.get(s)?.count ?? 0;
                                return (
                                    <Button
                                        key={s}
                                        size="sm"
                                        variant={statusFilter === s ? "default" : "outline"}
                                        onClick={() => {
                                            setStatusFilter(s);
                                            setPage(1);
                                        }}
                                    >
                                        {s} <span className="ml-1.5 opacity-70">{c}</span>
                                    </Button>
                                );
                            })}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] mb-4">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    className="pl-9"
                                    placeholder="Search party, order no, product…"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                            <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
                            <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
                        </div>

                        {error ? (
                            <p className="text-red-600 text-sm">{(error as Error).message}</p>
                        ) : isLoading ? (
                            <p className="text-muted-foreground text-sm py-8 text-center">Loading orders…</p>
                        ) : orders.length === 0 ? (
                            <p className="text-muted-foreground text-sm py-8 text-center">No orders for these filters.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Order</TableHead>
                                            <TableHead>Party</TableHead>
                                            <TableHead className="text-right">Items</TableHead>
                                            <TableHead className="text-right">Qty</TableHead>
                                            <TableHead className="text-right">Amount</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Checks</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {orders.map((o) => {
                                            const flagged = o.items.filter((i) => i.flags.length).length;
                                            return (
                                                <TableRow key={o._id} className="cursor-pointer" onClick={() => openOrder(o)}>
                                                    <TableCell>
                                                        <div className="font-medium">{o.orderNumber}</div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {format(new Date(o.createdAt), "dd MMM, HH:mm")}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div>{o.partyName}</div>
                                                        {!o.partyId && <div className="text-xs text-amber-600">Not in party list</div>}
                                                    </TableCell>
                                                    <TableCell className="text-right">{o.items.length}</TableCell>
                                                    <TableCell className="text-right">{o.totalQty.toLocaleString("en-IN")}</TableCell>
                                                    <TableCell className="text-right">{inr(o.totalAmount)}</TableCell>
                                                    <TableCell>
                                                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[o.status]}`}>
                                                            {o.status}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-xs space-x-1">
                                                        {o.hasImage && <ImageIcon className="inline h-4 w-4 text-muted-foreground" aria-label="Photo order" />}
                                                        {flagged > 0 && <Badge variant="outline">{flagged} flagged</Badge>}
                                                        {o.possibleDuplicateOf && <Badge variant="destructive">Duplicate?</Badge>}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        )}

                        {data && data.pagination.pages > 1 && (
                            <div className="flex items-center justify-end gap-2 mt-4 text-sm">
                                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                                    Prev
                                </Button>
                                <span>
                                    Page {page} / {data.pagination.pages}
                                </span>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={page >= data.pagination.pages}
                                    onClick={() => setPage((p) => p + 1)}
                                >
                                    Next
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            {/* Order detail / edit */}
            <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
                <SheetContent side="right" className="w-full sm:max-w-3xl p-0 overflow-y-auto">
                    {selected && (
                        <>
                            <SheetHeader className="border-b px-5 py-4">
                                <SheetTitle className="flex items-center gap-3">
                                    {selected.orderNumber}
                                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[selected.status]}`}>
                                        {selected.status}
                                    </span>
                                </SheetTitle>
                                <SheetDescription>
                                    {format(new Date(selected.createdAt), "dd MMM yyyy, HH:mm")} · read by {selected.extractedBy}
                                    {selected.hasImage && !selected.imageUrl ? " · photo not stored (check the original on WhatsApp)" : ""}
                                    {selected.approvedBy ? ` · approved by ${selected.approvedBy}` : ""}
                                </SheetDescription>
                            </SheetHeader>

                            <div className="px-5 py-4 space-y-5">
                                {selected.possibleDuplicateOf && (
                                    <p className="text-sm text-red-600 flex items-center gap-2">
                                        <AlertTriangle className="h-4 w-4" /> Possible duplicate of {selected.possibleDuplicateOf}
                                    </p>
                                )}

                                <label className="block text-sm font-medium">
                                    Party
                                    <select
                                        className={`${SELECT_CLASS} mt-1`}
                                        value={editPartyId}
                                        disabled={editLocked}
                                        onChange={(e) => setEditPartyId(e.target.value)}
                                    >
                                        <option value="">
                                            {selected.partyId ? "— Remove party —" : `— ${selected.partyName} (not in list) —`}
                                        </option>
                                        {parties.map((p) => (
                                            <option key={p._id} value={p._id}>
                                                {p.name} ({p.mobileNumber})
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                {selected.imageUrl && (
                                    <a href={selected.imageUrl} target="_blank" rel="noopener noreferrer" className="block">
                                        {/* eslint-disable-next-line @next/next/no-img-element -- signed Cloudinary URL, not a static asset */}
                                        <img
                                            src={selected.imageUrl}
                                            alt={`Order photo ${selected.orderNumber}`}
                                            className="max-h-96 w-full rounded-md border object-contain bg-muted"
                                        />
                                        <span className="text-xs text-muted-foreground">Open full size</span>
                                    </a>
                                )}

                                {selected.rawText && (
                                    <details className="text-sm">
                                        <summary className="cursor-pointer text-muted-foreground">Original message</summary>
                                        <pre className="mt-2 whitespace-pre-wrap rounded-md bg-muted p-3 font-mono text-xs">{selected.rawText}</pre>
                                    </details>
                                )}

                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="font-semibold">Items</h3>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={editLocked}
                                            onClick={() =>
                                                setEditItems((rows) => [...rows, { key: newKey(), rawName: "", productId: "", qty: "", rate: "" }])
                                            }
                                            className="gap-1"
                                        >
                                            <Plus className="h-4 w-4" /> Add item
                                        </Button>
                                    </div>

                                    <div className="space-y-3">
                                        {editItems.length === 0 && (
                                            <p className="text-sm text-muted-foreground">No items yet. Add them from the order message or photo.</p>
                                        )}
                                        {editItems.map((row, idx) => {
                                            const saved = selected.items[idx];
                                            const unchanged =
                                                saved &&
                                                saved.rawName === row.rawName &&
                                                (saved.productId || "") === row.productId &&
                                                String(saved.qty || "") === row.qty &&
                                                (saved.rate === undefined || saved.rate === null ? "" : String(saved.rate)) === row.rate;
                                            const partyRate = selectedParty?.approvedRates.find((r) => r.productId === row.productId)?.rate;
                                            const approvedRate = partyRate ?? productById.get(row.productId)?.price;
                                            return (
                                                <div key={row.key} className="rounded-lg border p-3 space-y-2">
                                                    <div className="grid gap-2 sm:grid-cols-[1fr_1.3fr_auto]">
                                                        <Input
                                                            placeholder="As written"
                                                            value={row.rawName}
                                                            disabled={editLocked}
                                                            onChange={(e) => updateRow(row.key, { rawName: e.target.value })}
                                                        />
                                                        <select
                                                            className={SELECT_CLASS}
                                                            value={row.productId}
                                                            disabled={editLocked}
                                                            onChange={(e) => updateRow(row.key, { productId: e.target.value })}
                                                        >
                                                            <option value="">— Auto-match from name —</option>
                                                            {products.map((p) => (
                                                                <option key={p.id} value={p.id}>
                                                                    {p.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <Button
                                                            size="icon"
                                                            variant="ghost"
                                                            disabled={editLocked}
                                                            aria-label="Remove item"
                                                            onClick={() => setEditItems((rows) => rows.filter((r) => r.key !== row.key))}
                                                        >
                                                            <X className="h-4 w-4" />
                                                        </Button>
                                                    </div>
                                                    <div className="grid grid-cols-3 gap-2 items-center">
                                                        <Input
                                                            type="number"
                                                            min={0}
                                                            placeholder="Qty"
                                                            value={row.qty}
                                                            disabled={editLocked}
                                                            onChange={(e) => updateRow(row.key, { qty: e.target.value })}
                                                        />
                                                        <Input
                                                            type="number"
                                                            min={0}
                                                            step="0.01"
                                                            placeholder="Rate (blank = approved)"
                                                            value={row.rate}
                                                            disabled={editLocked}
                                                            onChange={(e) => updateRow(row.key, { rate: e.target.value })}
                                                        />
                                                        <div className="text-xs text-muted-foreground">
                                                            Approved: {inr(approvedRate)}
                                                            {unchanged && saved && <div>Amount: {inr(saved.amount)}</div>}
                                                        </div>
                                                    </div>
                                                    {unchanged && saved && saved.flags.length > 0 && (
                                                        <div className="flex flex-wrap gap-1">
                                                            {saved.flags.map((f) => (
                                                                <Badge key={f} variant={BLOCKING.includes(f) ? "destructive" : "outline"}>
                                                                    {FLAG_LABELS[f]}
                                                                    {f === "low-confidence" && saved.productName ? `: ${saved.productName}?` : ""}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="flex justify-between text-sm font-medium border-t pt-3">
                                    <span>Total qty: {selected.totalQty.toLocaleString("en-IN")}</span>
                                    <span>Total: {inr(selected.totalAmount)}</span>
                                </div>
                                {isDirty && <p className="text-xs text-amber-600">Unsaved changes — totals update after saving.</p>}

                                <label className="block text-sm font-medium">
                                    Notes
                                    <Textarea
                                        className="mt-1"
                                        value={editNotes}
                                        maxLength={2000}
                                        disabled={editLocked}
                                        onChange={(e) => setEditNotes(e.target.value)}
                                    />
                                </label>

                                <div className="flex flex-wrap gap-2 border-t pt-4">
                                    {!editLocked && (
                                        <Button variant="outline" disabled={!isDirty || busy} onClick={() => saveEdits()} className="gap-2">
                                            <Save className="h-4 w-4" /> Save
                                        </Button>
                                    )}
                                    {needsMd && (
                                        <span className="self-center text-sm text-orange-600">
                                            Below approved rate: waiting for MD approval
                                        </span>
                                    )}
                                    {!needsMd &&
                                        (selected.status === "Review Pending" ||
                                        selected.status === "Rate Approval Pending" ||
                                        selected.status === "Rejected") && (
                                        <Button disabled={busy} onClick={() => saveEdits("approve")} className="button-primary gap-2">
                                            <CheckCircle className="h-4 w-4" />
                                            {isDirty ? "Save & approve" : selected.status === "Rate Approval Pending" ? "Approve rate" : "Approve"}
                                        </Button>
                                    )}
                                    {selected.status === "Approved" && (
                                        <Button disabled={busy} onClick={() => saveEdits("dispatch")} className="gap-2">
                                            <Truck className="h-4 w-4" /> Mark dispatched
                                        </Button>
                                    )}
                                    {selected.status !== "Rejected" && selected.status !== "Dispatched" && (
                                        <Button variant="outline" disabled={busy} onClick={() => saveEdits("reject")} className="gap-2">
                                            <Ban className="h-4 w-4" /> Reject
                                        </Button>
                                    )}
                                    {(selected.status === "Approved" || selected.status === "Dispatched" || selected.status === "Rejected") && (
                                        <Button variant="outline" disabled={busy} onClick={() => saveEdits("reopen")} className="gap-2">
                                            <RotateCcw className="h-4 w-4" /> Back to review
                                        </Button>
                                    )}
                                    {selected.status !== "Dispatched" && (
                                        <Button
                                            variant="destructive"
                                            disabled={busy}
                                            className="gap-2 ml-auto"
                                            onClick={() => {
                                                if (window.confirm(`Delete order ${selected.orderNumber}? This cannot be undone.`)) {
                                                    deleteOrder.mutate(selected._id);
                                                }
                                            }}
                                        >
                                            <Trash2 className="h-4 w-4" /> Delete
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </SheetContent>
            </Sheet>

            <PartiesSheet open={partiesOpen} onOpenChange={setPartiesOpen} products={products} />

            <Footer />
        </div>
    );
};

// ---------- Parties ----------

interface PartyRecord extends PartyOption {
    gstin?: string;
    notes?: string;
    active: boolean;
}

interface PartyDraft {
    id?: string;
    name: string;
    mobileNumber: string;
    city: string;
    gstin: string;
    active: boolean;
    rates: Array<{ key: string; productId: string; rate: string }>;
}

const emptyDraft = (): PartyDraft => ({ name: "", mobileNumber: "", city: "", gstin: "", active: true, rates: [] });

function PartiesSheet({
    open,
    onOpenChange,
    products,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    products: ProductOption[];
}) {
    const queryClient = useQueryClient();
    const [draft, setDraft] = useState<PartyDraft | null>(null);
    const [search, setSearch] = useState("");

    const { data, isLoading } = useQuery({
        queryKey: ["admin-parties"],
        queryFn: () => api<{ parties: PartyRecord[] }>("/api/admin/parties?includeInactive=true"),
        enabled: open,
    });
    const list = (data?.parties ?? []).filter((p) => {
        const q = search.trim().toLowerCase();
        return !q || p.name.toLowerCase().includes(q) || p.mobileNumber.includes(q) || (p.city || "").toLowerCase().includes(q);
    });

    const save = useMutation({
        mutationFn: (d: PartyDraft) => {
            const body = {
                ...(d.id ? { id: d.id } : {}),
                name: d.name.trim(),
                mobileNumber: d.mobileNumber.trim(),
                city: d.city.trim() || undefined,
                gstin: d.gstin.trim() || undefined,
                active: d.active,
                approvedRates: d.rates
                    .filter((r) => r.productId && r.rate.trim() !== "" && Number(r.rate) >= 0)
                    .map((r) => ({ productId: r.productId, rate: Number(r.rate) })),
            };
            return api<{ party: PartyRecord }>("/api/admin/parties", {
                method: d.id ? "PATCH" : "POST",
                body: JSON.stringify(body),
            });
        },
        onSuccess: ({ party }) => {
            toast.success(`Saved ${party.name}`);
            setDraft(null);
            queryClient.invalidateQueries({ queryKey: ["admin-parties"] });
            queryClient.invalidateQueries({ queryKey: ["admin-orders-meta"] });
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const edit = (p: PartyRecord) =>
        setDraft({
            id: p._id,
            name: p.name,
            mobileNumber: p.mobileNumber,
            city: p.city || "",
            gstin: p.gstin || "",
            active: p.active,
            rates: p.approvedRates.map((r) => ({ key: newKey(), productId: r.productId, rate: String(r.rate) })),
        });

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="right" className="w-full sm:max-w-2xl p-0 overflow-y-auto">
                <SheetHeader className="border-b px-5 py-4">
                    <SheetTitle>Parties</SheetTitle>
                    <SheetDescription>
                        Orders from a mobile number in this list are linked to the party and priced at its approved rates.
                    </SheetDescription>
                </SheetHeader>

                <div className="px-5 py-4 space-y-4">
                    {draft ? (
                        <form
                            className="space-y-3"
                            onSubmit={(e) => {
                                e.preventDefault();
                                save.mutate(draft);
                            }}
                        >
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Input required placeholder="Party name" value={draft.name} maxLength={150} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                                <Input required placeholder="WhatsApp mobile" value={draft.mobileNumber} maxLength={20} inputMode="tel" onChange={(e) => setDraft({ ...draft, mobileNumber: e.target.value })} />
                                <Input placeholder="City" value={draft.city} maxLength={100} onChange={(e) => setDraft({ ...draft, city: e.target.value })} />
                                <Input placeholder="GSTIN" value={draft.gstin} maxLength={15} onChange={(e) => setDraft({ ...draft, gstin: e.target.value })} />
                            </div>
                            <label className="flex items-center gap-2 text-sm">
                                <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
                                Active
                            </label>

                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="font-semibold text-sm">Approved rates</h3>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setDraft({ ...draft, rates: [...draft.rates, { key: newKey(), productId: "", rate: "" }] })}
                                    >
                                        <Plus className="h-4 w-4 mr-1" /> Add rate
                                    </Button>
                                </div>
                                {draft.rates.length === 0 && (
                                    <p className="text-xs text-muted-foreground">No party rates — product list price is used.</p>
                                )}
                                <div className="space-y-2">
                                    {draft.rates.map((r) => (
                                        <div key={r.key} className="grid grid-cols-[1fr_120px_auto] gap-2">
                                            <select
                                                className={SELECT_CLASS}
                                                value={r.productId}
                                                onChange={(e) =>
                                                    setDraft({
                                                        ...draft,
                                                        rates: draft.rates.map((x) => (x.key === r.key ? { ...x, productId: e.target.value } : x)),
                                                    })
                                                }
                                            >
                                                <option value="">— Product —</option>
                                                {products.map((p) => (
                                                    <option key={p.id} value={p.id}>
                                                        {p.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <Input
                                                type="number"
                                                min={0}
                                                step="0.01"
                                                placeholder="Rate"
                                                value={r.rate}
                                                onChange={(e) =>
                                                    setDraft({
                                                        ...draft,
                                                        rates: draft.rates.map((x) => (x.key === r.key ? { ...x, rate: e.target.value } : x)),
                                                    })
                                                }
                                            />
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                aria-label="Remove rate"
                                                onClick={() => setDraft({ ...draft, rates: draft.rates.filter((x) => x.key !== r.key) })}
                                            >
                                                <X className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="flex gap-2">
                                <Button type="submit" className="button-primary" disabled={save.isPending}>
                                    {save.isPending ? "Saving…" : "Save party"}
                                </Button>
                                <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                                    Cancel
                                </Button>
                            </div>
                        </form>
                    ) : (
                        <>
                            <div className="flex gap-2">
                                <Input placeholder="Search parties…" value={search} onChange={(e) => setSearch(e.target.value)} />
                                <Button onClick={() => setDraft(emptyDraft())} className="button-primary gap-1 shrink-0">
                                    <Plus className="h-4 w-4" /> Add party
                                </Button>
                            </div>
                            {isLoading ? (
                                <p className="text-sm text-muted-foreground">Loading…</p>
                            ) : list.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No parties yet.</p>
                            ) : (
                                <div className="divide-y rounded-lg border">
                                    {list.map((p) => (
                                        <button
                                            key={p._id}
                                            type="button"
                                            className="w-full text-left px-4 py-3 hover:bg-muted/50 flex items-center justify-between gap-3"
                                            onClick={() => edit(p)}
                                        >
                                            <div>
                                                <div className="font-medium">
                                                    {p.name} {!p.active && <Badge variant="outline">Inactive</Badge>}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {p.mobileNumber}
                                                    {p.city ? ` · ${p.city}` : ""}
                                                </div>
                                            </div>
                                            <span className="text-xs text-muted-foreground">{p.approvedRates.length} rates</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </SheetContent>
        </Sheet>
    );
}

export default AdminOrdersContent;
