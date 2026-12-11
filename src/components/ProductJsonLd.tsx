import { packHeading, productHeading } from "@/lib/manufacturing";
import type { Product, ProductPackVariant } from "@/types/product";
import { getPackPath, getProductPath } from "@/lib/productSlug";
import { siteName, siteUrl } from "@/lib/pageMetadata";
import JsonLd from "@/components/JsonLd";

export default function ProductJsonLd({ product, pack }: { product: Product; pack?: ProductPackVariant }) {
  const url = new URL(pack ? getPackPath(product, pack) : getProductPath(product), siteUrl).href;
  const images = pack?.images?.length ? pack.images : product.images;
  return <JsonLd data={{
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": url + "#product",
    url,
    name: pack ? packHeading(product, pack) : productHeading(product),
    description: product.detailedDescription || product.description,
    image: images.map(image => new URL(image, siteUrl).href),
    category: product.category,
    sku: product.id,
    additionalProperty: [
      ...(product.strengthVariants || []).map(value => ({ "@type": "PropertyValue", name: "Strength", value })),
      ...(product.packagingOptions || []).map(value => ({ "@type": "PropertyValue", name: "Packaging", value })),
      ...(pack ? [{ "@type": "PropertyValue", name: "Pack size", value: pack.label }] : []),
    ],
    manufacturer: { "@type": "Organization", "@id": siteUrl + "/#organization", name: siteName },
    brand: { "@type": "Brand", name: "Aster Medicines" },
  }} />;
}
