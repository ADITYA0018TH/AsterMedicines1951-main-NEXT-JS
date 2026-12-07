import Link from "next/link";

export default function SpecsSection() {
  return (
    <section id="specifications" className="bg-background py-20">
      <div className="container mx-auto max-w-4xl space-y-5 px-6">
        <h2 className="font-display text-4xl font-bold">Quality documentation for procurement</h2>
        <p>Preparing a supplier qualification file or tender? Include the formulation, presentation and documents required by your purchasing team so we can address the request for the correct product and facility.</p>
        <Link href="/contact?manufacturing=hajipur#contact-form" className="inline-block font-semibold underline">Contact the Hajipur facility</Link>
      </div>
    </section>
  );
}
