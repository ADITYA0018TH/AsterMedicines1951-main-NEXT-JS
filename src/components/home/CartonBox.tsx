import Image from "next/image";
import type { CSSProperties } from "react";
import type { ProductCarton } from "@/data/productCartons";

const mm = (value: number) => `calc(var(--mm) * ${value})`;

/**
 * A printed carton as a CSS 3D box, sized in real millimetres through --mm (the width of 1 mm).
 * Its parent must keep transform-style: preserve-3d. Back and bottom are left out: they never show here.
 */
export default function CartonBox({ carton, eager = false }: { carton: ProductCarton; eager?: boolean }) {
  const { lengthMm: w, breadthMm: h, heightMm: d, faces } = carton;
  const panels: { key: "front" | "left" | "right" | "top"; width: number; height: number; transform: string; shade: number }[] = [
    { key: "front", width: w, height: h, transform: `translateZ(${mm(d / 2)})`, shade: 0 },
    { key: "left", width: d, height: h, transform: `rotateY(-90deg) translateZ(${mm(w / 2)})`, shade: 0.16 },
    { key: "right", width: d, height: h, transform: `rotateY(90deg) translateZ(${mm(w / 2)})`, shade: 0.24 },
    { key: "top", width: w, height: d, transform: `rotateX(90deg) translateZ(${mm(h / 2)})`, shade: 0 },
  ];

  return (
    <span className="relative block [transform-style:preserve-3d]" style={{ width: mm(w), height: mm(h) }} aria-hidden="true">
      {panels.map(({ key, width, height, transform, shade }) => (
        <span
          key={key}
          className="absolute overflow-hidden bg-white [backface-visibility:hidden]"
          style={{
            width: mm(width), height: mm(height),
            left: mm((w - width) / 2), top: mm((h - height) / 2),
            transform,
          } as CSSProperties}
        >
          {faces[key] && (
            <Image
              src={faces[key]}
              alt=""
              fill
              draggable={false}
              loading={eager ? "eager" : "lazy"}
              sizes={key === "front" ? (w > h ? "300px" : "150px") : "96px"}
            />
          )}
          {shade > 0 && <span className="absolute inset-0 bg-black" style={{ opacity: shade }} />}
        </span>
      ))}
    </span>
  );
}
