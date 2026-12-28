import { pageMetadata } from "@/lib/pageMetadata";
import ProductCartonViewer from "@/components/ProductCartonViewer";
import { phenovilCarton } from "@/data/productCartons";

export const metadata = pageMetadata(
  "PHENOVIL Injection",
  "Rotate the 160 × 82 × 10 mm PHENOVIL Injection carton and explore all six panels.",
  "/cartons/phenovil",
  phenovilCarton.faces.front,
);

export default function PhenovilCartonPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">PHENOVIL Injection</h1>
      <p className="mb-6 mt-2 text-muted-foreground">Pheniramine Maleate Injection I.P.</p>
      <div className="overflow-hidden rounded-2xl border border-border">
        <ProductCartonViewer carton={phenovilCarton} name="PHENOVIL Injection" liveBackdrop />
      </div>
    </main>
  );
}
