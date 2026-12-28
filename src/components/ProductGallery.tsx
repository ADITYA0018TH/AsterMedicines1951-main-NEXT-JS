"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import dynamic from "next/dynamic";
import { Box, FlaskConical, Images, ZoomIn } from "lucide-react";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dexamethasoneCarton, getProductCarton } from "@/data/productCartons";
import type { Product } from "@/types/product";

const ImageLightbox = dynamic(() => import("@/components/ImageLightbox"), { ssr: false });
const ProductCartonViewer = dynamic(() => import("@/components/ProductCartonViewer"));
const ProductContainerViewer = dynamic(() => import("@/components/ProductContainerViewer"), { ssr: false });

export default function ProductGallery({ product }: { product: Product }) {
  const carton = getProductCarton(product);
  const container = product.container?.label ? product.container : null;
  const [lightbox, setLightbox] = useState<number | null>(null);
  const photos = product.images || [];
  const images = carton?.faces.front === dexamethasoneCarton.faces.front
    ? ["/cartons/dexamethasone/packshot.webp", ...photos]
    : photos.length ? photos : ["/placeholder.svg"];
  const carousel = (
    <Carousel className="w-full relative z-10" opts={{ loop: true }}>
        <CarouselContent>
            {images.map((img, index) => (
                <CarouselItem key={index}>
                    <button
                        onClick={() => setLightbox(index)}
                        className="aspect-square flex items-center justify-center p-4 sm:p-8 lg:p-12 w-full cursor-zoom-in"
                    >
                        <div className="relative w-full h-full transition-transform duration-500 group-hover:scale-105">
                            <Image
                                src={img}
                                alt={`${product.name} view ${index + 1}`}
                                fill
                                className="object-contain"
                                priority={index === 0}
                                sizes="(max-width: 768px) 100vw, 50vw"
                            />
                            {/* Zoom indicator */}
                            <div className="absolute bottom-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                                <ZoomIn className="w-3 h-3" />
                                Click to zoom
                            </div>
                        </div>
                    </button>
                </CarouselItem>
            ))}
        </CarouselContent>

        {images.length > 1 && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
                <CarouselPrevious className="static translate-y-0 h-10 w-10 border-0 bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:text-white" />
                <CarouselNext className="static translate-y-0 h-10 w-10 border-0 bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:text-white" />
            </div>
        )}
    </Carousel>
  );

  return (
    <div className="w-full min-w-0 bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-[2rem] border border-slate-200 dark:border-white/10 shadow-xl sm:shadow-2xl overflow-hidden relative group">
      {carton || container ? (
        <Tabs defaultValue={carton ? "carton" : "container"} className="gap-0">
          <div className="flex justify-center border-b border-border py-3">
            <TabsList aria-label="Product gallery" className="h-10">
              {carton && <TabsTrigger value="carton" className="px-3 sm:px-4 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"><Box />360° carton</TabsTrigger>}
              {container && <TabsTrigger value="container" className="px-3 sm:px-4 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"><FlaskConical />3D {container.kind}</TabsTrigger>}
              <TabsTrigger value="photos" className="px-4 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"><Images />Photos</TabsTrigger>
            </TabsList>
          </div>
          {carton && <TabsContent value="carton" className="mt-0"><ProductCartonViewer carton={carton} name={product.name} liveBackdrop /></TabsContent>}
          {container && <TabsContent value="container" className="mt-0"><ProductContainerViewer container={container} name={product.name} /></TabsContent>}
          <TabsContent value="photos" className="mt-0">{carousel}</TabsContent>
        </Tabs>
      ) : carousel}
      {lightbox !== null && createPortal(<ImageLightbox images={images} initialIndex={lightbox} isOpen onClose={() => setLightbox(null)} alt={product.name} />, document.body)}
    </div>
  );
}
