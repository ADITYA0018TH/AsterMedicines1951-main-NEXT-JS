"use client";

import React, { useState, useRef, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { manufacturingSections } from "@/lib/manufacturing";
import { registeredOffice } from "@/data/companyLocations";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Mail, Phone, MapPin, Clock, Send, Loader2, Globe, Building2 } from "lucide-react";
import { trackWebsiteEvent, type EnquiryType } from "@/lib/enquiryAnalytics";
import { submitContactForm } from "@/services/api";
import Button3D from "@/components/ui/Button3D";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { motion } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";

type ContactPrefill = { subject: string; message: string; enquiryType: EnquiryType; productId?: string };

// Turns links like /contact?request=sample&product=X or ?manufacturing=hajipur into a
// prefilled subject and message. Runs in the browser so /contact can be served as static
// HTML (cacheable, and allowed into the back/forward cache).
function prefillFromParams(params: URLSearchParams): ContactPrefill {
    const get = (key: string) => params.get(key) ?? undefined;
    const request = get("request");
    const product = get("product");
    const productId = get("productId");
    const querySubject = get("subject");
    const queryMessage = get("message");
    const prefix = request === "sample" ? "Request a sample of " : request === "enquiry" ? "Enquiry about " : "";
    const enquiryType: EnquiryType = request === "formulary" || request === "sample" || request === "enquiry" ? request : "general";
    const manufacturingPage = manufacturingSections.find(page => page.slug === get("manufacturing"));
    const fallbackSubject = querySubject?.trim() ? querySubject.trim().slice(0, 200) : "";
    const subject = manufacturingPage ? "Quotation request – " + manufacturingPage.link : request === "formulary" ? "Request for product formulary" : prefix && product?.trim() ? (prefix + product.trim()).slice(0, 200) : fallbackSubject;
    return {
        subject,
        message: queryMessage?.trim() ? queryMessage.trim().slice(0, 1500) : "",
        enquiryType,
        productId: productId && /^(?:[0-9]{1,6}|[a-f0-9]{24})$/i.test(productId) ? productId : undefined,
    };
}

// Kept in its own Suspense boundary: useSearchParams would otherwise make Next render the
// whole contact page in the browser instead of serving it as HTML.
const ContactParamsSync = ({ onChange }: { onChange: (prefill: ContactPrefill) => void }) => {
    const searchParams = useSearchParams();
    useEffect(() => {
        onChange(prefillFromParams(new URLSearchParams(searchParams.toString())));
    }, [searchParams, onChange]);
    return null;
};

const mapEmbedUrl = "https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d14381.04147794262!2d85.242669!3d25.695802!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39ed5dc20dd92747%3A0x1099ecc93f65d691!2sASTER%20MEDICINES%20PVT%20LTD!5e0!3m2!1sen!2sus!4v1753964078498!5m2!1sen!2sus";
const mapLinkUrl = "https://maps.app.goo.gl/hQDTvWxUv5rqNafW7";

const ContactContent = () => {
    const { resolvedTheme } = useTheme();
    const { t, tx } = useLanguage();
    const [mounted, setMounted] = useState(false);
    const [showMap, setShowMap] = useState(false);

    // Refs for animations
    const containerRef = useRef(null);
    const formRef = useRef(null);
    const infoRef = useRef(null);

    React.useEffect(() => {
        setMounted(true);
    }, []);

    const [{ subject: initialSubject, enquiryType, productId }, setPrefill] = useState<ContactPrefill>({ subject: "", message: "", enquiryType: "general" });
    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        mobileNumber: "",
        subject: "",
        message: ""
    });
    const applyPrefill = React.useCallback((prefill: ContactPrefill) => {
        setPrefill(prefill);
        setFormData(prev => ({ ...prev, subject: prefill.subject, message: prefill.message || prev.message }));
    }, []);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        if (name === 'mobileNumber') {
            const numericValue = value.replace(/\D/g, '');
            setFormData(prev => ({ ...prev, [name]: numericValue }));
            return;
        }
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        const promise = submitContactForm({ ...formData, productIds: productId ? [productId] : undefined });

        toast.promise(promise, {
            loading: tx('Sending message...'),
            success: () => {
                setFormData({
                    firstName: "", lastName: "", email: "", mobileNumber: "", subject: initialSubject, message: ""
                });
                return tx('Message sent successfully! We will get back to you soon.');
            },
            error: (error: any) => {
                return error.message || tx('Failed to connect to the server.');
            },
        });

        try {
            await promise;
            trackWebsiteEvent(enquiryType === "sample" ? "sample_request" : "generate_lead", { enquiry_type: enquiryType, product_id: productId });
        } catch (error) {
            // Error is handled by toast
        } finally {
            setIsSubmitting(false);
        }
    };

    // GSAP Animations
    useGSAP(() => {
        gsap.registerPlugin(ScrollTrigger);

        const tl = gsap.timeline();

        // Hero Intro
        tl.from(".hero-text-reveal", {
            y: 100,
            opacity: 0,
            duration: 1,
            stagger: 0.1,
            ease: "power4.out"
        })
            .from(".hero-subtext", {
                opacity: 0,
                y: 20,
                duration: 0.8,
                ease: "power3.out"
            }, "-=0.5");

        // Card Stagger - Replaced with Framer Motion in JSX for better reliability
        // gsap.from(".info-card-item", { ... }); // Removed to prevent visibility race conditions

        // Form Animation
        gsap.from(formRef.current, {
            scrollTrigger: {
                trigger: formRef.current,
                start: "top 80%",
            },
            y: 50,
            opacity: 0,
            duration: 0.8,
            ease: "power3.out"
        });

    }, { scope: containerRef });

    return (
        <div ref={containerRef} className="min-h-screen bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white transition-colors duration-500 overflow-x-hidden selection:bg-orange-500/30">
            <Navbar />
            <Suspense fallback={null}>
                <ContactParamsSync onChange={applyPrefill} />
            </Suspense>

            <main className="relative pt-24 lg:pt-32 pb-32 mb:pb-40">
                {/* Background Decor */}
                <div className="absolute top-0 right-0 -z-10 w-[50vw] h-[50vw] bg-orange-500/10 rounded-full blur-[100px] opacity-60 hidden md:block animate-pulse" />
                <div className="absolute bottom-0 left-0 -z-10 w-[40vw] h-[40vw] bg-blue-500/10 rounded-full blur-[100px] opacity-60 hidden md:block" />

                <div className="container mx-auto px-4 md:px-6 lg:px-12">
                    {/* Hero Section */}
                    <div className="text-center mb-12 lg:mb-24 space-y-4 md:space-y-6">
                        <div className="overflow-hidden pt-4">
                            <h1 className="hero-text-reveal text-4xl md:text-7xl lg:text-8xl font-display font-bold text-slate-900 dark:text-white leading-tight">
                                {tx("Let's Start a")} <br />
                                <span className="text-transparent bg-clip-text bg-orange-500"> {tx("Conversation.")}</span>
                            </h1>
                        </div>
                        <p className="hero-subtext text-base md:text-xl text-slate-600 dark:text-neutral-400 max-w-2xl mx-auto leading-relaxed px-4">
                            {tx("Whether you need precision manufacturing or have a question about our global standards, our team is here to listen and deliver.")}
                        </p>
                    </div>

                    <div className="grid lg:grid-cols-12 gap-8 items-start">
                        {/* Left Column: Contact Info & Map */}
                        <div ref={infoRef} className="lg:col-span-5 space-y-6 md:space-y-8">
                            <div className="space-y-4">
                                <h2 className="text-xl md:text-2xl font-bold font-display text-slate-900 dark:text-white mb-6 flex items-center gap-3">
                                    <Globe className="w-5 h-5 md:w-6 md:h-6 text-orange-500" />
                                    {t("contact.title")}
                                </h2>

                                {[{
                                    icon: <Mail className="w-5 h-5" />,
                                    label: tx("Email Us"),
                                    value: "accounts@astermedicines.com, hr@astermedicines.com, astermedicinespvtltd@gmail.com",
                                    color: "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                                }, {
                                    icon: <Phone className="w-5 h-5" />,
                                    label: tx("Call Us"),
                                    value: "+91 7909071165",
                                    color: "bg-green-500/10 text-green-600 dark:text-green-400"
                                }, {
                                    icon: <MapPin className="w-5 h-5" />,
                                    label: tx("Registered office · Patna"),
                                    value: registeredOffice,
                                    color: "bg-red-500/10 text-red-600 dark:text-red-400"
                                }, {
                                    icon: <MapPin className="w-5 h-5" />,
                                    label: tx("Manufacturing plant · Hajipur"),
                                    value: "E-4 (Part), Phase-II, Industrial Area, Hajipur, Vaishali, Bihar-844101",
                                    color: "bg-red-500/10 text-red-600 dark:text-red-400"
                                }, {
                                    icon: <Clock className="w-5 h-5" />,
                                    label: tx("Working Hours"),
                                    value: tx("Mon - Sat: 9AM - 6PM"),
                                    color: "bg-purple-500/10 text-purple-600 dark:text-purple-400"
                                }].map((item, idx) => (
                                    <motion.div
                                        key={idx}
                                        initial={{ opacity: 0, x: -20 }}
                                        whileInView={{ opacity: 1, x: 0 }}
                                        viewport={{ once: true, margin: "-50px" }}
                                        transition={{ duration: 0.5, delay: idx * 0.1 }}
                                        className="info-card-item group p-4 rounded-2xl bg-white/50 dark:bg-white/5 border border-slate-200 dark:border-white/10 backdrop-blur-sm hover:bg-white dark:hover:bg-white/10 transition-all duration-300 flex items-center gap-4 shadow-sm hover:shadow-md"
                                    >
                                        <div className={`p-3 rounded-xl ${item.color}`}>
                                            {item.icon}
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-slate-500 dark:text-neutral-400">{item.label}</p>
                                            <p className="text-sm md:text-lg font-semibold text-slate-900 dark:text-slate-200 break-words">{item.value}</p>
                                        </div>
                                    </motion.div>
                                ))}
                            </div>

                            {/* Map Card */}
                            <div className="info-card-item relative group overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 shadow-lg h-[250px] md:h-[300px]">
                                <div className="absolute inset-0 z-0 bg-slate-200 dark:bg-neutral-800" />
                                {showMap ? (
                                    <iframe
                                        title={tx("Map of the Aster Medicines plant in Hajipur")}
                                        src={mapEmbedUrl}
                                        width="100%"
                                        height="100%"
                                        style={{
                                            filter: mounted && resolvedTheme === 'dark' ? 'invert(90%) hue-rotate(180deg) contrast(90%)' : 'none',
                                            border: 0
                                        }}
                                        allowFullScreen
                                        referrerPolicy="no-referrer-when-downgrade"
                                        className="grayscale hover:grayscale-0 transition-all duration-700 ease-in-out relative z-10"
                                    />
                                ) : (
                                    // Click to load: the Google Maps embed sets a dozen third-party cookies and
                                    // loads ~1 MB of script, so it only loads when a visitor asks for it.
                                    <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(#94a3b833_1px,transparent_1px)] [background-size:18px_18px] p-6 text-center">
                                        <MapPin className="h-8 w-8 text-orange-600 dark:text-orange-400" aria-hidden="true" />
                                        <p className="text-sm font-medium text-slate-700 dark:text-neutral-300">E-4 (Part), Phase-II, Industrial Area, Hajipur</p>
                                        <div className="flex flex-wrap items-center justify-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setShowMap(true)}
                                                className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-700 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
                                            >
                                                {tx("Show map")}
                                            </button>
                                            <a
                                                href={mapLinkUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 dark:border-white/20 dark:text-white dark:hover:bg-white/10"
                                            >
                                                {tx("Open in Google Maps")}
                                            </a>
                                        </div>
                                    </div>
                                )}
                                <div className="absolute bottom-4 left-4 z-20 bg-white/90 dark:bg-black/80 backdrop-blur-md px-4 py-2 rounded-full border border-slate-200 dark:border-white/10 shadow-lg flex items-center gap-2">
                                    <Building2 className="w-4 h-4 text-orange-500" />
                                    <span className="text-xs font-bold text-slate-900 dark:text-white">{tx("Manufacturing Plant")}</span>
                                </div>
                            </div>
                        </div>

                        {/* Right Column: Contact Form */}
                        <div className="lg:col-span-1 hidden lg:block" /> {/* Spacer */}

                        <div id="contact-form" ref={formRef} className="scroll-mt-24 lg:col-span-6 w-full">
                            <div className="relative p-6 md:p-10 rounded-3xl bg-white dark:bg-neutral-900/60 border border-slate-200 dark:border-white/10 shadow-2xl backdrop-blur-xl">

                                <div className="mb-8">
                                    <h2 className="text-2xl md:text-3xl font-display font-bold text-slate-900 dark:text-white mb-2">{initialSubject || tx("Send a Message")}</h2>
                                    <p className="text-slate-500 dark:text-neutral-400 text-sm md:text-base">{tx("Fill in the form below and our team will get back to you within 24 hours.")}</p>
                                </div>



                                <form onSubmit={handleSubmit} className="space-y-4 md:space-y-6">
                                    <div className="grid sm:grid-cols-2 gap-4 md:gap-6">
                                        <div className="space-y-2 group">
                                            <label className="text-sm font-medium text-slate-700 dark:text-neutral-300 ml-1 transition-colors group-focus-within:text-orange-600 dark:group-focus-within:text-orange-500">{t("contact.first_name")}</label>
                                            <input
                                                type="text" name="firstName" value={formData.firstName} onChange={handleChange} required
                                                className="w-full px-4 md:px-5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:border-orange-500 focus:ring-4 focus:ring-orange-500 transition-all outline-none placeholder:text-slate-400 dark:placeholder:text-neutral-600"
                                                placeholder="Aster"
                                            />
                                        </div>
                                        <div className="space-y-2 group">
                                            <label className="text-sm font-medium text-slate-700 dark:text-neutral-300 ml-1 transition-colors group-focus-within:text-orange-600 dark:group-focus-within:text-orange-500">{t("contact.last_name")}</label>
                                            <input
                                                type="text" name="lastName" value={formData.lastName} onChange={handleChange}
                                                className="w-full px-4 md:px-5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:border-orange-500 focus:ring-4 focus:ring-orange-500 transition-all outline-none placeholder:text-slate-400 dark:placeholder:text-neutral-600"
                                                placeholder="Medicines"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid sm:grid-cols-2 gap-4 md:gap-6">
                                        <div className="space-y-2 group">
                                            <label className="text-sm font-medium text-slate-700 dark:text-neutral-300 ml-1 transition-colors group-focus-within:text-orange-500 dark:group-focus-within:text-orange-500">{t("contact.email")}</label>
                                            <input
                                                type="email" name="email" value={formData.email} onChange={handleChange} required
                                                className="w-full px-4 md:px-5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:border-orange-500 focus:ring-4 focus:ring-orange-500 transition-all outline-none placeholder:text-slate-400 dark:placeholder:text-neutral-600"
                                                placeholder="aster@astermedicines.com"
                                            />
                                        </div>
                                        <div className="space-y-2 group">
                                            <label className="text-sm font-medium text-slate-700 dark:text-neutral-300 ml-1 transition-colors group-focus-within:text-orange-500 dark:group-focus-within:text-orange-500">{t("contact.phone")}</label>
                                            <input
                                                type="tel" name="mobileNumber" value={formData.mobileNumber} onChange={handleChange} required
                                                className="w-full px-4 md:px-5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:border-orange-500 focus:ring-4 focus:ring-orange-500 transition-all outline-none placeholder:text-slate-400 dark:placeholder:text-neutral-600"
                                                placeholder="+91 **********"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2 group">
                                        <label className="text-sm font-medium text-slate-700 dark:text-neutral-300 ml-1 transition-colors group-focus-within:text-orange-600 dark:group-focus-within:text-orange-500">{t("contact.subject")}</label>
                                        <input
                                            type="text" name="subject" value={formData.subject} onChange={handleChange}
                                            className="w-full px-4 md:px-5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:border-orange-500 focus:ring-4 focus:ring-orange-500 transition-all outline-none placeholder:text-slate-400 dark:placeholder:text-neutral-600"
                                            placeholder={tx("How can we help you?")}
                                        />
                                    </div>

                                    <div className="space-y-2 group">
                                        <label className="text-sm font-medium text-slate-700 dark:text-neutral-300 ml-1 transition-colors group-focus-within:text-orange-600 dark:group-focus-within:text-orange-500">{t("contact.message")}</label>
                                        <textarea
                                            name="message" value={formData.message} onChange={handleChange} required rows={4}
                                            className="w-full px-4 md:px-5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:border-orange-500 focus:ring-4 focus:ring-orange-500 transition-all outline-none placeholder:text-slate-400 dark:placeholder:text-neutral-600 resize-none"
                                            placeholder={tx("Tell us more about your requirements...")}
                                        />
                                    </div>

                                    <div className="pt-2">
                                        <Button3D
                                            type="submit"
                                            disabled={isSubmitting}
                                            className="w-full group"
                                            variant="primary"
                                        >
                                            {isSubmitting ? (
                                                <span className="flex items-center justify-center gap-2">
                                                    <Loader2 className="w-5 h-5 animate-spin" />
                                                    {t("contact.sending")}
                                                </span>
                                            ) : (
                                                <span className="flex items-center justify-center gap-2">
                                                    {t("contact.send")}
                                                    <Send className="w-4 h-4 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                                                </span>
                                            )}
                                        </Button3D>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
};

export default ContactContent;