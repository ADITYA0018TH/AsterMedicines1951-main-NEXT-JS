"use client";

import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    MorphingDialog,
    MorphingDialogTrigger,
    MorphingDialogContent,
    MorphingDialogTitle,
    MorphingDialogClose,
    MorphingDialogContainer,
    useMorphingDialog
} from "@/components/ui/morphing-dialog";
import { Loader2, Package, FileText, IndianRupee, Layers, LayoutGrid, Image as ImageIcon, Star, Save } from "lucide-react";
import NeonCheckbox from "@/components/ui/NeonCheckbox";
import { toast } from "sonner";
import ImageDropzone from "@/components/ImageDropzone";

import CartonEditor from "@/components/CartonEditor";
import ContainerEditor from "@/components/ContainerEditor";
import PackVariantsEditor from "@/components/PackVariantsEditor";
import LinkedSizesEditor, { type LinkableProduct, type SizeLink } from "@/components/LinkedSizesEditor";
import { getPackSlug } from "@/lib/productSlug";
import { getProductCarton, type ProductCarton } from "@/data/productCartons";
import type { ProductContainer } from "@/data/productContainers";
import type { ProductPackVariant } from "@/types/product";

interface Product {
    slug?: string;
    carton?: ProductCarton | null;
    container?: ProductContainer | null;
    packVariants?: ProductPackVariant[];
    sizeGroup?: string;
    packLabel?: string;
    _id: string;
    name: string;
    description: string;
    price: number;
    category: string;
    images: string[];
    stock: number;
    featured: boolean;
    strengthVariants?: string[];
    packagingOptions?: string[];
    shelfLife?: string;
    storageConditions?: string;
    composition?: string;
    dosageInstructions?: string;
    indications?: string;
    sideEffects?: string;
    precautions?: string;
    isQualityAssured?: boolean;
    isGmpCertified?: boolean;
    isWhoApproved?: boolean;
}

interface AdminProductFormProps {
    product?: Product; // If provided, we are in Edit mode
    trigger: React.ReactNode;
    triggerClassName?: string;
    triggerStyle?: React.CSSProperties;
    /** Open with this packing selected in Different Packings. */
    initialPackIndex?: number;
}

function validationMessage(body: { message?: string; errors?: Record<string, { _errors?: string[] } | string[]> }, fallback: string) {
    const details = Object.entries(body.errors || {}).flatMap(([field, value]) =>
        Array.isArray(value) ? value : (value._errors || []).map(message => field + ": " + message)
    );
    return details.join(" · ") || body.message || fallback;
}

const ProductFormContent = ({ product, initialPackIndex }: { product?: Product; initialPackIndex?: number }) => {
    const { setIsOpen } = useMorphingDialog();
    const queryClient = useQueryClient();

    const initialCarton = product ? getProductCarton(product) : null;
    const [carton, setCarton] = useState(initialCarton);
    const initialContainer = product?.container ?? null;
    const [container, setContainer] = useState(initialContainer);
    const [packVariants, setPackVariants] = useState<ProductPackVariant[]>(product?.packVariants || []);
    const [uploadingCarton, setUploadingCarton] = useState(false);

    // Separate products that are other sizes of this one.
    const { data: linkableProducts = [], isLoading: loadingLinkable, isSuccess: linkableLoaded } = useQuery({
        queryKey: ["admin-products-linkable"],
        queryFn: async (): Promise<LinkableProduct[]> => {
            const response = await fetch("/api/products");
            if (!response.ok) throw new Error("Failed to load products");
            const items: LinkableProduct[] = await response.json();
            return items.map(item => ({ id: item.id, name: item.name, slug: item.slug, sizeGroup: item.sizeGroup, packLabel: item.packLabel }));
        },
    });
    const [packLabel, setPackLabel] = useState(product?.packLabel || "");
    // Until the admin edits the links, show the products already in this product's size group.
    const [editedSizeLinks, setSizeLinks] = useState<SizeLink[] | null>(null);
    const sizeLinksReady = !product?.sizeGroup || !loadingLinkable;
    const sizeLinks: SizeLink[] = editedSizeLinks ?? (product?.sizeGroup
        ? linkableProducts
            .filter(item => item.sizeGroup === product.sizeGroup && item.id !== product._id)
            .map(item => ({ productId: item.id, label: item.packLabel || "" }))
        : []);

    const saveSizeLinks = async (productId: string) => {
        const changed = editedSizeLinks !== null || packLabel.trim() !== (product?.packLabel || "");
        // Never save links that were not loaded: that would unlink the existing sizes.
        if (!changed || (product?.sizeGroup && !linkableLoaded)) return;
        const response = await fetch("/api/admin/products/size-links", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                productId,
                packLabel: packLabel.trim(),
                links: sizeLinks.map(link => ({ productId: link.productId, label: link.label.trim() })),
            }),
        });
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error("Product saved, but linking the other sizes failed: " + validationMessage(errorData, "please try again"));
        }
    };

    // Initial state based on product prop (if editing)
    const [formData, setFormData] = useState({
        name: product?.name || "",
        description: product?.description || "",
        price: product?.price.toString() || "",
        category: product?.category || "",
        images: product?.images || [] as string[],
        stock: product?.stock.toString() || "",
        featured: product?.featured || false,
        strengthVariants: product?.strengthVariants?.join("\n") || "",
        packagingOptions: product?.packagingOptions?.join("\n") || "",
        storageConditions: product?.storageConditions || "",
        shelfLife: product?.shelfLife || "",
        composition: product?.composition || "",
        dosageInstructions: product?.dosageInstructions || "",
        indications: product?.indications || "",
        sideEffects: product?.sideEffects || "",
        precautions: product?.precautions || "",
        isQualityAssured: product?.isQualityAssured || false,
        isGmpCertified: product?.isGmpCertified || false,
        isWhoApproved: product?.isWhoApproved || false,
    });

    const createMutation = useMutation({
        mutationFn: async (data: Record<string, unknown>) => {
            const response = await fetch("/api/products", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(validationMessage(errorData, "Failed to create product"));
            }
            const body = await response.json();
            await saveSizeLinks(String(body.product._id));
            return body;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["admin-products"] });
            queryClient.invalidateQueries({ queryKey: ["products"] });
            queryClient.invalidateQueries({ queryKey: ["admin-products-linkable"] });
            toast.success("Product created successfully");
            setIsOpen(false);
        },
        onError: (error: Error) => toast.error(error.message),
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
            const response = await fetch(`/api/products/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(validationMessage(errorData, "Failed to update product"));
            }
            const body = await response.json();
            await saveSizeLinks(id);
            return body;
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ["admin-products"] });
            queryClient.invalidateQueries({ queryKey: ["products"] });
            queryClient.invalidateQueries({ queryKey: ["admin-products-linkable"] });
            queryClient.invalidateQueries({ queryKey: ["product", variables.id] });
            toast.success("Product updated successfully");
            setIsOpen(false);
        },
        onError: (error: Error) => toast.error(error.message),
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const variantImages = packVariants.flatMap(variant => variant.images || []).filter(Boolean);
        const effectiveImages = formData.images.length ? formData.images : variantImages;
        if (!effectiveImages.length) {
            toast.error("Upload at least one product image before saving.");
            return;
        }
        if (uploadingCarton) return;
        if (carton && !carton.faces.front) {
            toast.error("Upload the front panel artwork before saving the 360° carton.");
            return;
        }
        if (container && (!container.label || !(container.sizeMl > 0))) {
            toast.error("Enter the fill volume and upload the label artwork before saving the 3D ampoule or vial.");
            return;
        }
        const seenPackSlugs = new Set<string>();
        for (let i = 0; i < packVariants.length; i++) {
            const variant = packVariants[i];
            if (!variant.label.trim()) {
                toast.error(`Enter a pack size label for packing ${i + 1}.`);
                return;
            }
            // Each packing gets its own page at /products/<product>/<pack size>, so sizes must differ.
            const packSlug = getPackSlug(variant);
            if (seenPackSlugs.has(packSlug)) {
                toast.error(`Two packings share the pack size "${variant.label.trim()}". Give each packing a different pack size.`);
                return;
            }
            seenPackSlugs.add(packSlug);
            if (variant.carton && !variant.carton.faces.front) {
                toast.error(`Upload the front panel artwork for "${variant.label.trim()}".`);
                return;
            }
            if (variant.container && (!variant.container.label || !(variant.container.sizeMl > 0))) {
                toast.error(`Enter the fill volume and upload the label artwork for the 3D ${variant.container.kind} of "${variant.label.trim()}".`);
                return;
            }
        }
        const cleanedVariants = packVariants.map(variant => ({
            ...(variant.name?.trim() ? { name: variant.name.trim() } : {}),
            label: variant.label.trim(),
            ...(variant.price !== undefined && !Number.isNaN(variant.price) ? { price: variant.price } : {}),
            ...(variant.stock !== undefined && !Number.isNaN(variant.stock) ? { stock: variant.stock } : {}),
            images: variant.images || [],
            ...(variant.carton !== undefined ? { carton: variant.carton } : {}),
            ...(variant.container !== undefined ? { container: variant.container } : {}),
        }));
        const data = {
            ...formData,
            images: effectiveImages,
            strengthVariants: formData.strengthVariants.split("\n").map(value => value.trim()).filter(Boolean),
            packagingOptions: formData.packagingOptions.split("\n").map(value => value.trim()).filter(Boolean),
            carton: carton === initialCarton ? undefined : carton,
            container: container === initialContainer ? undefined : container,
            packVariants: cleanedVariants,
            price: parseFloat(formData.price),
            stock: parseInt(formData.stock),
        };

        if (product) {
            updateMutation.mutate({ id: product._id, data });
        } else {
            createMutation.mutate(data);
        }
    };

    const isSubmitting = createMutation.isPending || updateMutation.isPending;

    return (
        <div className="relative">
            <MorphingDialogClose className="z-50" />
            <MorphingDialogTitle className="text-2xl font-display font-bold text-brand-accent mb-6">
                {product ? "Edit Product" : "Add New Product"}
            </MorphingDialogTitle>

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                        <Label htmlFor="name" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                            <Package className="w-4 h-4" />
                            Product Name
                        </Label>
                        <Input
                            id="name"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            required
                            className="w-full px-4 py-3 h-auto rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground"
                        />
                    </div>
                    <div>
                        <Label htmlFor="category" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                            <LayoutGrid className="w-4 h-4" />
                            Category
                        </Label>
                        <Input
                            id="category"
                            value={formData.category}
                            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                            required
                            className="w-full px-4 py-3 h-auto rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground"
                        />
                    </div>
                </div>
                <div>
                    <Label htmlFor="description" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                        <FileText className="w-4 h-4" />
                        Description
                    </Label>
                    <Textarea
                        id="description"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        required
                        className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground resize-none"
                    />
                </div>

                {/* New Fields Section */}
                <div className="space-y-6 border-t border-border pt-6">
                    <div>
                        <Label htmlFor="composition" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                            <FileText className="w-4 h-4" />
                            Composition
                        </Label>
                        <Textarea
                            id="composition"
                            value={formData.composition}
                            onChange={(e) => setFormData({ ...formData, composition: e.target.value })}
                            className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground resize-none"
                            placeholder="Enter product composition..."
                        />
                    </div>
                    <div>
                        <Label htmlFor="dosageInstructions" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                            <FileText className="w-4 h-4" />
                            Dosage Instructions
                        </Label>
                        <Textarea
                            id="dosageInstructions"
                            value={formData.dosageInstructions}
                            onChange={(e) => setFormData({ ...formData, dosageInstructions: e.target.value })}
                            className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground resize-none"
                            placeholder="Enter dosage instructions..."
                        />
                    </div>
                    <div>
                        <Label htmlFor="indications" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                            <FileText className="w-4 h-4" />
                            Indications
                        </Label>
                        <Textarea
                            id="indications"
                            value={formData.indications}
                            onChange={(e) => setFormData({ ...formData, indications: e.target.value })}
                            className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground resize-none"
                            placeholder="Enter indications..."
                        />
                    </div>
                    <div>
                        <Label htmlFor="sideEffects" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                            <FileText className="w-4 h-4" />
                            Side Effects
                        </Label>
                        <Textarea
                            id="sideEffects"
                            value={formData.sideEffects}
                            onChange={(e) => setFormData({ ...formData, sideEffects: e.target.value })}
                            className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground resize-none"
                            placeholder="Enter side effects..."
                        />
                    </div>
                    <div>
                        <Label htmlFor="precautions" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                            <FileText className="w-4 h-4" />
                            Precautions
                        </Label>
                        <Textarea
                            id="precautions"
                            value={formData.precautions}
                            onChange={(e) => setFormData({ ...formData, precautions: e.target.value })}
                            className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground resize-none"
                            placeholder="Enter precautions..."
                        />
                    </div>
                </div>
                <fieldset className="space-y-4">
                    <legend className="text-sm font-semibold">Approved label details</legend>
                    <p className="text-sm text-muted-foreground">Copy the wording from the approved label for this presentation. Enter each strength and pack size on a separate line.</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {([
                            ["strengthVariants", "Strengths", "e.g. 1g Vial\n500mg Vial"],
                            ["packagingOptions", "Pack sizes", "e.g. 10 vials/box\n1 vial/box"],
                            ["storageConditions", "Storage conditions", "Enter storage conditions..."],
                            ["shelfLife", "Shelf life", "Enter shelf life (e.g. 24 months)..."],
                        ] as const).map(([field, label, placeholder]) => (
                            <div key={field}>
                                <Label
                                    htmlFor={field}
                                    className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground"
                                >
                                    <FileText className="w-4 h-4" />
                                    {label}
                                </Label>
                                <Textarea
                                    id={field}
                                    value={formData[field]}
                                    rows={2}
                                    maxLength={field === "storageConditions" ? 500 : field === "shelfLife" ? 100 : undefined}
                                    onChange={e => setFormData({ ...formData, [field]: e.target.value })}
                                    className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground resize-none"
                                    placeholder={placeholder}
                                />
                            </div>
                        ))}
                    </div>
                </fieldset>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                        <Label htmlFor="price" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                            <IndianRupee className="w-4 h-4" />
                            Price
                        </Label>
                        <Input
                            id="price"
                            type="number"
                            step="0.01"
                            value={formData.price}
                            onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                            required
                            className="w-full px-4 py-3 h-auto rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground"
                        />
                    </div>
                    <div>
                        <Label htmlFor="stock" className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                            <Layers className="w-4 h-4" />
                            Stock
                        </Label>
                        <Input
                            id="stock"
                            type="number"
                            value={formData.stock}
                            onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                            required
                            className="w-full px-4 py-3 h-auto rounded-lg bg-secondary border border-border text-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent transition-all outline-none placeholder:text-muted-foreground"
                        />
                    </div>
                </div>

                <div className="p-4 bg-secondary/50 rounded-xl border border-border">
                    <Label className="flex items-center gap-2 mb-4 text-sm font-medium text-muted-foreground">
                        <ImageIcon className="w-4 h-4" />
                        Product Images
                    </Label>
                    <ImageDropzone
                        onImagesUploaded={(urls) => setFormData(current => ({ ...current, images: urls }))}
                        existingImages={formData.images}
                        maxFiles={10}
                    />
                </div>
                <CartonEditor carton={carton} onChange={setCarton} busy={uploadingCarton || isSubmitting} onUploadChange={setUploadingCarton} />
                <ContainerEditor container={container} onChange={setContainer} busy={uploadingCarton || isSubmitting} onUploadChange={setUploadingCarton} />
                <PackVariantsEditor
                    initialIndex={initialPackIndex}
                    variants={packVariants}
                    onChange={setPackVariants}
                    busy={uploadingCarton || isSubmitting}
                    onUploadChange={setUploadingCarton}
                />
                <LinkedSizesEditor
                    productId={product?._id}
                    sizeGroup={product?.sizeGroup}
                    products={linkableProducts}
                    loading={loadingLinkable || !sizeLinksReady}
                    packLabel={packLabel}
                    onPackLabelChange={setPackLabel}
                    links={sizeLinks}
                    onChange={setSizeLinks}
                    busy={uploadingCarton || isSubmitting}
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
                    <div className="flex items-center space-x-2 bg-secondary/50 p-4 rounded-xl border border-border">
                        <NeonCheckbox
                            id="isQualityAssured"
                            checked={formData.isQualityAssured || false}
                            onChange={(checked) => setFormData({ ...formData, isQualityAssured: checked })}
                        />
                        <Label htmlFor="isQualityAssured" className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                            Quality Assured
                        </Label>
                    </div>
                    <div className="flex items-center space-x-2 bg-secondary/50 p-4 rounded-xl border border-border">
                        <NeonCheckbox
                            id="isGmpCertified"
                            checked={formData.isGmpCertified || false}
                            onChange={(checked) => setFormData({ ...formData, isGmpCertified: checked })}
                        />
                        <Label htmlFor="isGmpCertified" className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                            GMP Certified
                        </Label>
                    </div>
                    <div className="flex items-center space-x-2 bg-secondary/50 p-4 rounded-xl border border-border">
                        <NeonCheckbox
                            id="isWhoApproved"
                            checked={formData.isWhoApproved || false}
                            onChange={(checked) => setFormData({ ...formData, isWhoApproved: checked })}
                        />
                        <Label htmlFor="isWhoApproved" className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                            WHO Approved
                        </Label>
                    </div>
                </div>

                <div className="flex items-center space-x-2 bg-secondary/50 p-4 rounded-xl border border-border">
                    <NeonCheckbox
                        id="featured"
                        checked={formData.featured}
                        onChange={(checked) => setFormData({ ...formData, featured: checked })}
                    />
                    <Label htmlFor="featured" className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                        <Star className={`w-4 h-4 ${formData.featured ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground'}`} />
                        Featured Product
                    </Label>
                </div>
                <div className="flex gap-4 justify-end pt-4">
                    <Button type="button" variant="outline" onClick={() => setIsOpen(false)} className="px-6 h-12 border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors">
                        Cancel
                    </Button>
                    <Button type="submit" disabled={isSubmitting || uploadingCarton} className="px-6 h-12 bg-brand-accent hover:bg-brand-accent/90 text-white font-medium rounded-lg shadow-lg hover:shadow-brand-accent/25 transition-all duration-300 group">
                        {isSubmitting ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                            <Save className="mr-2 h-4 w-4 group-hover:scale-110 transition-transform" />
                        )}
                        {product ? "Update" : "Create"} Product
                    </Button>
                </div>
            </form>
        </div>
    );
};

export default function AdminProductForm({ product, trigger, triggerClassName, triggerStyle, initialPackIndex }: AdminProductFormProps) {
    return (
        <MorphingDialog transition={{ type: 'spring', bounce: 0.05, duration: 0.25 }}>
            <MorphingDialogTrigger className={triggerClassName} style={triggerStyle}>
                {trigger}
            </MorphingDialogTrigger>
            <MorphingDialogContainer>
                <MorphingDialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto overflow-x-hidden w-[95vw] sm:w-full rounded-2xl backdrop-blur-xl bg-background/95 border-brand-accent/20 shadow-2xl p-6 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-track]:my-4 [&::-webkit-scrollbar-thumb]:bg-orange-500 [&::-webkit-scrollbar-thumb]:rounded-full">
                    <ProductFormContent product={product} initialPackIndex={initialPackIndex} />
                </MorphingDialogContent>
            </MorphingDialogContainer>
        </MorphingDialog>
    );
}
