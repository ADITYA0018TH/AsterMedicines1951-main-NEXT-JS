import Image from "next/image";
import { cn } from "@/lib/utils";

type AnimatedLogoProps = {
  width: number;
  height: number;
  className?: string;
  /** The logo sits on a white surface even in dark mode, so keep the normal colours. */
  onWhite?: boolean;
};

/**
 * Aster logo that draws itself once. The animation is CSS inside the SVG file, so it plays
 * from a plain image and stays still for visitors who prefer reduced motion.
 * Dark mode swaps in a copy with light lettering, because the navy is unreadable on black.
 */
const AnimatedLogo = ({ width, height, className, onWhite = false }: AnimatedLogoProps) => (
  <>
    <Image
      src="/uploads/aster-logo-animated.svg"
      alt="Aster Medicines Logo"
      width={width}
      height={height}
      className={cn("object-contain", className, !onWhite && "dark:hidden")}
      priority
      unoptimized
    />
    {!onWhite && (
      <Image
        src="/uploads/aster-logo-animated-dark.svg"
        alt="Aster Medicines Logo"
        width={width}
        height={height}
        className={cn("object-contain", className, "hidden dark:block")}
        unoptimized
      />
    )}
  </>
);

export default AnimatedLogo;
