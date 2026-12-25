import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck, ExternalLink } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import { T } from "@/context/LanguageContext";
import { pageMetadata } from "@/lib/pageMetadata";
import { formatCertificateDate, isCertificateValid, isoCertificate as cert } from "@/data/certifications";

// Re-checked daily, so the page disappears once the certificate expires.
export const revalidate = 86400;

export const metadata = pageMetadata(
  "Quality and Certifications",
  `Aster Medicines is certified to ${cert.standard} (${cert.system}) by ${cert.body}, certificate no. ${cert.number}, for its Hajipur manufacturing plant.`,
  "/quality"
);

export default function QualityPage() {
  if (!isCertificateValid(cert)) notFound();
  const details: [string, string][] = [
    ["Standard", `${cert.standard}, ${cert.system}`],
    ["Certifying body", cert.body],
    ["Accreditation", cert.accreditation],
    ["Certificate number", cert.number],
    ["Date of certification", formatCertificateDate(cert.issued)],
    ["Valid until", formatCertificateDate(cert.expires)],
    ["Surveillance audits due", cert.surveillance.map(formatCertificateDate).join(", ")],
  ];
  return <>
    <Navbar />
    <BreadcrumbJsonLd items={[{ name: "Home", item: "/" }, { name: "Quality and Certifications", item: "/quality" }]} />
    <main id="main-content" className="mx-auto max-w-6xl px-6 pt-36 pb-20">
      <p className="mb-3 inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-brand-accent">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" /> {cert.standard}
      </p>
      <h1 className="font-display text-4xl md:text-5xl font-bold"><T>Quality and Certifications</T></h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted-foreground">
        <T>Our quality management system is independently audited and certified to ISO 9001:2015, covering both our registered office in Patna and our manufacturing plant in Hajipur.</T>
      </p>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_minmax(0,420px)] lg:items-start">
        <section aria-labelledby="iso-details" className="space-y-8">
          <h2 id="iso-details" className="text-2xl font-semibold">{cert.standard} <span className="text-muted-foreground font-normal">· <T>{cert.system}</T></span></h2>
          <dl className="divide-y divide-border rounded-2xl border border-border bg-card">
            {details.map(([label, value]) => (
              <div key={label} className="grid gap-1 px-5 py-4 sm:grid-cols-[200px_1fr]">
                <dt className="text-sm font-medium text-muted-foreground"><T>{label}</T></dt>
                <dd className="font-medium [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
            <div className="grid gap-1 px-5 py-4 sm:grid-cols-[200px_1fr]">
              <dt className="text-sm font-medium text-muted-foreground"><T>Scope</T></dt>
              <dd className="font-medium"><T>{cert.scope}</T></dd>
            </div>
          </dl>
          <p className="text-sm text-muted-foreground">
            <T>The certificate stays valid subject to successful surveillance audits. Procurement teams can verify it with the certifying body using the certificate number above.</T>{" "}
            <a className="inline-flex items-center gap-1 underline" href={cert.verifyUrl} target="_blank" rel="noopener noreferrer">
              <T>Verify with Toris Management</T> <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </p>
          <Link className="inline-block rounded-lg bg-foreground px-5 py-3 text-background" href="/contact"><T>Request quality documents</T></Link>
        </section>

        <figure className="mx-auto w-full max-w-[420px]">
          <Image
            src={cert.image.src}
            width={cert.image.width}
            height={cert.image.height}
            sizes="(min-width: 1024px) 420px, 90vw"
            alt={`${cert.standard} certificate of registration for Aster Medicines Private Limited, no. ${cert.number}`}
            className="pointer-events-none select-none rounded-xl border border-border shadow-xl"
            draggable={false}
          />
          <figcaption className="mt-3 text-center text-xs text-muted-foreground"><T>Watermarked copy for reference. Please verify with the certifying body.</T></figcaption>
        </figure>
      </div>
    </main>
    <Footer />
  </>;
}
