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
import { T } from "@/context/LanguageContext";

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
      <h1 className="font-display text-4xl md:text-5xl font-bold"><T>{page.title}</T></h1>
      <p className="text-lg leading-relaxed"><T>{page.description}</T></p>
      {page.slug === "hajipur" && <section className="space-y-3">
        <h2 className="text-2xl font-semibold"><T>Plant and registered office</T></h2>
        <p><strong><T>Manufacturing plant</T></strong><br />{factoryAddress}</p>
        <a className="inline-block underline" href="https://www.google.com/maps?cid=1196247525139797649"><T>View the Hajipur factory on Google Maps</T></a>
        <p><strong><T>Registered office</T></strong><br />{registeredOffice}</p>
        <p><T>For supplier qualification, specify the product and the manufacturing or quality documents your procurement team needs.</T></p>
      </section>}
      {page.slug === "third-party-injections" && <section className="space-y-3">
        <h2 className="text-2xl font-semibold"><T>What to include in your manufacturing enquiry</T></h2>
        <ul className="list-disc pl-6 space-y-2"><li><T>Generic name, strength and required dosage form</T></li><li><T>Vial or ampoule size, units per carton and brand artwork requirements</T></li><li><T>Estimated order quantity, delivery location and target date</T></li></ul>
        <p><T>Our team can then confirm feasibility, packaging options and lead time for your order.</T></p>
      </section>}
      {familyPage && <section className="space-y-3">
        <h2 className="text-2xl font-semibold"><T>Catalogue presentations</T></h2>
        {products.length ? <ul className="divide-y divide-border">{products.map(p => <li key={p.id} className="py-4">
          <Link className="font-semibold underline" href={getProductPath(p)}>{productHeading(p)}</Link>
          {productPresentation(p) && productPresentation(p) !== p.name && <p className="text-muted-foreground">{productPresentation(p)}</p>}
        </li>)}</ul> : <p><T>Contact the catalogue team for the current list of presentations.</T></p>}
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
      <Link className="inline-block rounded-lg bg-foreground text-background px-5 py-3" href={{ pathname: "/contact", query: { manufacturing: page.slug }, hash: "contact-form" }}><T>Request a quotation</T></Link>
      <nav aria-label="Explore manufacturing" className="flex flex-wrap gap-5 border-t pt-6">{manufacturingSections.filter(p => p.slug !== page.slug).map(p =>
        <Link className="underline" key={p.slug} href={manufacturingPath(p.slug)}><T>{p.link}</T></Link>)}<Link className="underline" href="/products"><T>Full product catalogue</T></Link></nav>
    </main><Footer />
  </>;
}
