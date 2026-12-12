import { packHeading, productHeading } from "@/lib/manufacturing";
import type { Product, ProductPackVariant } from "@/types/product";
import { getPackPages, getPackPath, getProductPath } from "@/lib/productSlug";
import { siteName, siteUrl } from "@/lib/pageMetadata";
import JsonLd from "@/components/JsonLd";

const absolute = (path: string) => new URL(path, siteUrl).href;

/**
 * schema.org markup for a product page or one of its pack size pages.
 * A product with pack size pages is a ProductGroup that varies by size, with one
 * variant per pack page; each pack page is a Product with its own `size` that
 * points back to the group. Prices are not shown on the site, so no Offer is given.
 */
export default function ProductJsonLd({ product, pack }: { product: Product; pack?: ProductPackVariant }) {
  const productUrl = absolute(getProductPath(product));
  const groupId = productUrl + "#product-group";
  const packPages = getPackPages(product.packVariants);
  const images = (pack?.images?.length ? pack.images : product.images).map(absolute);

  const shared = {
    description: product.detailedDescription || product.description,
    category: product.category,
    manufacturer: { "@type": "Organization", "@id": siteUrl + "/#organization", name: siteName },
    brand: { "@type": "Brand", name: "Aster Medicines" },
  };
  const properties = [
    ...(product.strengthVariants || []).map(value => ({ "@type": "PropertyValue", name: "Strength", value })),
    ...(product.packagingOptions || []).map(value => ({ "@type": "PropertyValue", name: "Packaging", value })),
  ];
  const group = { "@type": "ProductGroup", "@id": groupId, url: productUrl, name: productHeading(product), productGroupID: product.id };

  if (pack) {
    const url = absolute(getPackPath(product, pack));
    const slug = packPages.find(page => page.pack === pack)?.slug;
    return <JsonLd data={{
      "@context": "https://schema.org",
      "@type": "Product",
      "@id": url + "#product",
      url,
      name: packHeading(product, pack),
      image: images,
      sku: slug ? `${product.id}-${slug}` : product.id,
      size: pack.label,
      ...shared,
      additionalProperty: [...properties, { "@type": "PropertyValue", name: "Pack size", value: pack.label }],
      ...(packPages.length ? { isVariantOf: group, inProductGroupWithID: product.id } : {}),
    }} />;
  }

  if (!packPages.length) {
    return <JsonLd data={{
      "@context": "https://schema.org",
      "@type": "Product",
      "@id": productUrl + "#product",
      url: productUrl,
      name: productHeading(product),
      image: images,
      sku: product.id,
      ...shared,
      additionalProperty: properties,
    }} />;
  }

  return <JsonLd data={{
    "@context": "https://schema.org",
    ...group,
    image: images,
    ...shared,
    additionalProperty: properties,
    variesBy: ["https://schema.org/size"],
    hasVariant: packPages.map(({ pack: variant, slug }) => {
      const url = absolute(getPackPath(product, variant));
      return {
        "@type": "Product",
        "@id": url + "#product",
        url,
        name: packHeading(product, variant),
        sku: `${product.id}-${slug}`,
        size: variant.label,
        image: (variant.images?.length ? variant.images : product.images).map(absolute),
        inProductGroupWithID: product.id,
      };
    }),
  }} />;
}
