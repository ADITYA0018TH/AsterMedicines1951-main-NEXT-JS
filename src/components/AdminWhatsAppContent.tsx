"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Loader2, MessageCircle, XCircle } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";

interface StatusResponse {
    connections: Array<{
        id: string;
        wabaId: string;
        phoneNumberId: string;
        displayPhoneNumber?: string;
        verifiedName?: string;
        connectedBy?: string;
        updatedAt: string;
    }>;
    ready: { appId: boolean; configId: boolean; webhook: boolean };
}

interface FbLoginResponse {
    authResponse?: { code?: string } | null;
    status?: string;
}

declare global {
    interface Window {
        FB?: {
            init: (opts: Record<string, unknown>) => void;
            login: (cb: (r: FbLoginResponse) => void, opts: Record<string, unknown>) => void;
        };
        fbAsyncInit?: () => void;
    }
}

const APP_ID = process.env.NEXT_PUBLIC_META_APP_ID || "";
const CONFIG_ID = process.env.NEXT_PUBLIC_WHATSAPP_CONFIG_ID || "";
const GRAPH_VERSION = process.env.NEXT_PUBLIC_WHATSAPP_GRAPH_VERSION || "v21.0";

function loadSdk(): Promise<void> {
    return new Promise((resolve, reject) => {
        if (window.FB) return resolve();
        window.fbAsyncInit = () => {
            window.FB!.init({ appId: APP_ID, autoLogAppEvents: true, xfbml: false, version: GRAPH_VERSION });
            resolve();
        };
        const s = document.createElement("script");
        s.src = "https://connect.facebook.net/en_US/sdk.js";
        s.async = true;
        s.defer = true;
        s.crossOrigin = "anonymous";
        s.onerror = () => reject(new Error("Could not load the Facebook SDK (ad blocker?)"));
        document.body.appendChild(s);
    });
}

export default function AdminWhatsAppContent() {
    const router = useRouter();
    const qc = useQueryClient();
    const [busy, setBusy] = useState(false);
    // The popup sends the code (login callback) and the number (postMessage) separately.
    const pending = useRef<{ code?: string; wabaId?: string; phoneNumberId?: string }>({});

    const { data, isLoading } = useQuery({
        queryKey: ["admin-whatsapp"],
        queryFn: async () => {
            const res = await fetch("/api/admin/whatsapp");
            if (!res.ok) throw new Error("Could not load WhatsApp status");
            return (await res.json()) as StatusResponse;
        },
    });

    const finish = useCallback(async () => {
        const p = pending.current;
        if (!p.code || !p.wabaId || !p.phoneNumberId) return;
        pending.current = {};
        try {
            const res = await fetch("/api/admin/whatsapp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(p),
            });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(body.message || "Connection failed");
            toast.success(`Connected ${body.displayPhoneNumber || "WhatsApp number"}`);
            qc.invalidateQueries({ queryKey: ["admin-whatsapp"] });
        } catch (e) {
            toast.error((e as Error).message);
        } finally {
            setBusy(false);
        }
    }, [qc]);

    useEffect(() => {
        const onMessage = (event: MessageEvent) => {
            if (!/(^|\.)facebook\.com$/.test(new URL(event.origin).hostname)) return;
            let msg: { type?: string; event?: string; data?: Record<string, string> };
            try {
                msg = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
            } catch {
                return;
            }
            if (msg?.type !== "WA_EMBEDDED_SIGNUP") return;
            if (msg.event === "CANCEL" || msg.event === "ERROR") {
                pending.current = {};
                setBusy(false);
                if (msg.event === "ERROR") toast.error(msg.data?.error_message || "Meta signup reported an error");
                return;
            }
            if (msg.data?.waba_id && msg.data?.phone_number_id) {
                pending.current.wabaId = msg.data.waba_id;
                pending.current.phoneNumberId = msg.data.phone_number_id;
                finish();
            }
        };
        window.addEventListener("message", onMessage);
        return () => window.removeEventListener("message", onMessage);
    }, [finish]);

    const connect = async () => {
        if (!APP_ID || !CONFIG_ID) {
            toast.error("NEXT_PUBLIC_META_APP_ID and NEXT_PUBLIC_WHATSAPP_CONFIG_ID are not set");
            return;
        }
        setBusy(true);
        pending.current = {};
        try {
            await loadSdk();
            window.FB!.login(
                (response) => {
                    const code = response.authResponse?.code;
                    if (!code) {
                        setBusy(false);
                        toast.info("Signup was closed before finishing");
                        return;
                    }
                    pending.current.code = code;
                    finish();
                },
                {
                    config_id: CONFIG_ID,
                    response_type: "code",
                    override_default_response_type: true,
                    // Coexistence: keep using the WhatsApp Business app on the phone.
                    extras: { setup: {}, featureType: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" },
                }
            );
        } catch (e) {
            setBusy(false);
            toast.error((e as Error).message);
        }
    };

    const conn = data?.connections[0];
    const check = (ok: boolean | undefined, label: string) => (
        <li className="flex items-center gap-2 text-sm">
            {ok ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <XCircle className="h-4 w-4 text-red-500" />}
            {label}
        </li>
    );

    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <main className="container mx-auto max-w-3xl px-4 pb-16 pt-32">
                <Button variant="outline" onClick={() => router.push("/admin/orders")} className="mb-6 gap-2">
                    <ArrowLeft className="h-4 w-4" /> Back to Orders
                </Button>
                <h1 className="mb-2 flex items-center gap-2 text-3xl font-bold">
                    <MessageCircle className="h-7 w-7 text-green-600" /> WhatsApp number
                </h1>
                <p className="mb-8 text-muted-foreground">
                    Connect the business WhatsApp number so orders sent to it arrive here automatically. The number keeps
                    working in the WhatsApp Business app on the phone.
                </p>

                <section className="mb-6 rounded-xl border p-6">
                    <h2 className="mb-3 font-semibold">Status</h2>
                    {isLoading ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                    ) : conn ? (
                        <div className="space-y-1 text-sm">
                            <p className="text-lg font-semibold text-green-700">
                                Connected: {conn.displayPhoneNumber || conn.phoneNumberId}
                            </p>
                            {conn.verifiedName && <p>Name: {conn.verifiedName}</p>}
                            <p className="text-muted-foreground">
                                Since {new Date(conn.updatedAt).toLocaleString("en-IN")}
                                {conn.connectedBy ? ` by ${conn.connectedBy}` : ""}
                            </p>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">No number connected yet.</p>
                    )}
                    <ul className="mt-4 space-y-1">
                        {check(data?.ready.appId, "Meta app ID set (NEXT_PUBLIC_META_APP_ID)")}
                        {check(data?.ready.configId, "Signup configuration set (NEXT_PUBLIC_WHATSAPP_CONFIG_ID)")}
                        {check(data?.ready.webhook, "Webhook secrets set (WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET)")}
                    </ul>
                </section>

                <section className="rounded-xl border p-6">
                    <h2 className="mb-2 font-semibold">{conn ? "Reconnect" : "Connect"} the number</h2>
                    <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                        <li>Keep the phone with the WhatsApp Business app nearby.</li>
                        <li>Click the button and log in with the Facebook account that owns the business portfolio.</li>
                        <li>Choose &quot;Connect your existing WhatsApp Business app&quot; and pick the number.</li>
                        <li>Scan the QR code shown, from WhatsApp Business on the phone, and approve.</li>
                    </ol>
                    <Button onClick={connect} disabled={busy} className="gap-2 bg-green-600 hover:bg-green-700">
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
                        {conn ? "Reconnect WhatsApp number" : "Connect WhatsApp number"}
                    </Button>
                </section>
            </main>
            <Footer />
        </div>
    );
}
