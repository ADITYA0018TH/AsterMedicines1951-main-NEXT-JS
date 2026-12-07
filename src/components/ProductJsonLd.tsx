import { productHeading } from "@/lib/manufacturing";
import type { Product } from "@/types/product";
import { getProductPath } from "@/lib/productSlug";
import { siteName, siteUrl } from "@/lib/pageMetadata";
import JsonLd from "@/components/JsonLd";

export default function ProductJsonLd({ product }: { product: Product }) {
  const url = new URL(getProductPath(product), siteUrl).href;
  return <JsonLd data={{
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": url + "#product",
    url,
    name: productHeading(product),
    description: product.detailedDescription || product.description,
    image: product.images.map(image => new URL(image, siteUrl).href),
    category: product.category,
    sku: product.id,
    additionalProperty: [
      ...(product.strengthVariants || []).map(value => ({ "@type": "PropertyValue", name: "Strength", value })),
      ...(product.packagingOptions || []).map(value => ({ "@type": "PropertyValue", name: "Packaging", value })),
    ],
    manufacturer: { "@type": "Organization", "@id": siteUrl + "/#organization", name: siteName },
    brand: { "@type": "Brand", name: "Aster Medicines" },
  }} />;
}
