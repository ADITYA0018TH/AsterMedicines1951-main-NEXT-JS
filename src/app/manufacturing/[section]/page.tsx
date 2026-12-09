import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import ManufacturingEstimator, { type DosageFormKey } from "@/components/ManufacturingEstimator";
import { factoryAddress, registeredOffice } from "@/data/companyLocations";
import { manufacturingPath, manufacturingSections, productFamily, productHeading, productPresentation } from "@/lib/manufacturing";
import { pageMetadata } from "@/lib/pageMetadata";
import { getProductPath } from "@/lib/productSlug";
import { getCatalogueProducts } from "@/lib/products";

type Props = { params: Promise<{ section: string }> };
export const revalidate = 3600;

export function generateStaticParams() {
  return manufacturingSections.map(({ slug }) => ({ section: slug }));
}

async function getSection({ params }: Props) {
  const { section } = await params;
  return manufacturingSections.find(item => item.slug === section) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const page = await getSection(props);
  return pageMetadata(page.title, page.description, manufacturingPath(page.slug));
}

export default async function ManufacturingPage(props: Props) {
  const page = await getSection(props);
  const familyPage = page.slug === "dry-powder-injections" || page.slug === "liquid-injection-ampoules";
  const products = familyPage ? (await getCatalogueProducts()).filter(p => productFamily(p) === page.slug) : [];
  return <>
    <Navbar />
    <BreadcrumbJsonLd items={[{ name: "Home", item: "/" }, { name: page.title, item: manufacturingPath(page.slug) }]} />
    <main id="main-content" className="mx-auto max-w-4xl px-6 pt-36 pb-20 space-y-8">
      <h1 className="font-display text-4xl md:text-5xl font-bold">{page.title}</h1>
      <p className="text-lg leading-relaxed">{page.description}</p>
      {page.slug === "hajipur" && <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Plant and registered office</h2>
        <p><strong>Manufacturing plant</strong><br />{factoryAddress}</p>
        <a className="inline-block underline" href="https://www.google.com/maps?cid=1196247525139797649">View the Hajipur factory on Google Maps</a>
        <p><strong>Registered office</strong><br />{registeredOffice}</p>
        <p>For supplier qualification, specify the product and the manufacturing or quality documents your procurement team needs.</p>
      </section>}
      {page.slug === "third-party-injections" && <section className="space-y-3">
        <h2 className="text-2xl font-semibold">What to include in your manufacturing enquiry</h2>
        <ul className="list-disc pl-6 space-y-2"><li>Generic name, strength and required dosage form</li><li>Vial or ampoule size, units per carton and brand artwork requirements</li><li>Estimated order quantity, delivery location and target date</li></ul>
        <p>Our team can then confirm feasibility, packaging options and lead time for your order.</p>
      </section>}
      {familyPage && <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Catalogue presentations</h2>
        {products.length ? <ul className="divide-y divide-border">{products.map(p => <li key={p.id} className="py-4">
          <Link className="font-semibold underline" href={getProductPath(p)}>{productHeading(p)}</Link>
          {productPresentation(p) && productPresentation(p) !== p.name && <p className="text-muted-foreground">{productPresentation(p)}</p>}
        </li>)}</ul> : <p>Contact the catalogue team for the current list of presentations.</p>}
      </section>}
      <section aria-label="Manufacturing Quote Estimator">
        <ManufacturingEstimator
          defaultForm={
            (page.slug === "liquid-injection-ampoules"
              ? "liquid-ampoule"
              : "dry-powder") as DosageFormKey
          }
        />
      </section>
      <Link className="inline-block rounded-lg bg-foreground text-background px-5 py-3" href={{ pathname: "/contact", query: { manufacturing: page.slug }, hash: "contact-form" }}>Request a quotation</Link>
      <nav aria-label="Explore manufacturing" className="flex flex-wrap gap-5 border-t pt-6">{manufacturingSections.filter(p => p.slug !== page.slug).map(p =>
        <Link className="underline" key={p.slug} href={manufacturingPath(p.slug)}>{p.link}</Link>)}<Link className="underline" href="/products">Full product catalogue</Link></nav>
    </main><Footer />
  </>;
}
