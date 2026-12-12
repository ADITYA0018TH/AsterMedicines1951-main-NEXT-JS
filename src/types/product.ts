import type { ProductCarton } from "@/data/productCartons";
import type { ProductContainer } from "@/data/productContainers";

export interface ProductPackVariant {
    /** Product name shown on this packing's own page, e.g. "Astone TX Syrup 200 mL" */
    name?: string;
    label: string;
    price?: number;
    stock?: number;
    images?: string[];
    carton?: ProductCarton | null;
    container?: ProductContainer | null;
}

export interface Product {
    carton?: ProductCarton | null;
    /** 3D ampoule or vial with the label wrapped round it. */
    container?: ProductContainer | null;
    packVariants?: ProductPackVariant[];
    /** Separate products that are other sizes of this one share the same group id. */
    sizeGroup?: string;
    /** This product's own size, shown on the size links, e.g. "200 mL". */
    packLabel?: string;
    id: string;
    slug?: string;
    /** Catalogue card for one packing: link to that packing's own page. */
    path?: string;
    name: string;
    description: string;
    category: string;
    dosage: string;
    features: string[];
    images: string[];
    price: number;
    availability: string;
    detailedDescription?: string;
    composition?: string;
    indications?: string;
    dosageInstructions?: string;
    sideEffects?: string;
    precautions?: string;
    isQualityAssured?: boolean;
    isGmpCertified?: boolean;
    isWhoApproved?: boolean;
    stock?: number;
    featured?: boolean;
    /** e.g. ["1g Vial", "500mg Vial"] */
    strengthVariants?: string[];
    /** e.g. ["10 vials/box", "1 vial/box"] */
    packagingOptions?: string[];
    /** e.g. "Store below 25°C, away from light" */
    storageConditions?: string;
    /** e.g. "24 months" */
    shelfLife?: string;
}
