import Image from "next/image";
import { cn } from "@/lib/utils";

type AnimatedLogoProps = {
  width: number;
  height: number;
  className?: string;
};

/**
 * Aster logo that draws itself once. The animation is CSS inside the SVG file, so it plays
 * from a plain image and stays still for visitors who prefer reduced motion.
 * Brand colours stay the same in light and dark mode.
 */
const AnimatedLogo = ({ width, height, className }: AnimatedLogoProps) => (
  <Image
    src="/uploads/aster-logo-animated.svg"
    alt="Aster Medicines Logo"
    width={width}
    height={height}
    className={cn("object-contain", className)}
    priority
    unoptimized
  />
);

export default AnimatedLogo;
