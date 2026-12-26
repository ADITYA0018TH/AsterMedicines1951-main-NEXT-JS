"use client";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion"; // Removed AnimatePresence as it was used for the old menu
import {
  Home,
  Package,
  Info,
  Mail,
  BookOpen
} from "lucide-react"; // Added icons for the bottom bar
import AnimatedLogo from "./AnimatedLogo";
import ThemeToggle from "./ThemeToggle";
import { useLanguage } from "@/context/LanguageContext";
import GlassSurface from "@/components/ui/GlassSurface";
import { cn } from "@/lib/utils";
import { useBackdropTones, type BackdropTone } from "@/hooks/use-backdrop-tone";

// Orange that stays readable on the backdrop: the brighter one on dark, the deeper one on light.
const accentFor = (tone: BackdropTone | null): CSSProperties | undefined =>
  tone ? ({ "--accent": tone === "dark" ? "25 100% 50%" : "22 100% 37%" } as CSSProperties) : undefined;

const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  // Removed isMobileMenuOpen state as it is no longer needed
  const pathname = usePathname();
  const { tx } = useLanguage();
  const [hoveredLink, setHoveredLink] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  // The navbars are see-through, so pick text colour from whatever is painted behind them.
  const desktopLinksRef = useRef<HTMLDivElement>(null);
  const mobileBarRef = useRef<HTMLDivElement>(null);
  const desktopTones = useBackdropTones(desktopLinksRef, "[data-nav-item]", [pathname, isDesktop]);
  const mobileTones = useBackdropTones(mobileBarRef, "[data-nav-item]", [pathname, isDesktop]);
  // The logo keeps its own navy, so it gets a white plate wherever the page behind it is dark.
  const logoRef = useRef<HTMLDivElement>(null);
  const [logoTone] = useBackdropTones(logoRef, "[data-nav-logo]", [pathname, isDesktop], false);
  const textFor = (tone: BackdropTone | null | undefined) =>
    tone === "dark" ? "text-white" : tone === "light" ? "text-black" : "text-black dark:text-white";
  // Active label: bright orange only on dark backdrops; on light ones the deeper brand
  // orange keeps the 10px label readable (WCAG AA 4.5:1).
  const activeFor = (tone: BackdropTone | null | undefined) =>
    tone === "dark" ? "text-[#FE5C02]" : tone === "light" ? "text-[#BD4500]" : "text-[#BD4500] dark:text-[#FE5C02]";
  const mutedFor = (tone: BackdropTone | null | undefined) =>
    tone === "dark" ? "text-gray-300" : tone === "light" ? "text-gray-600" : "text-gray-500 dark:text-gray-400";

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };

    const checkDesktop = () => {
      setIsDesktop(window.matchMedia("(min-width: 768px)").matches);
    };

    checkDesktop();
    window.addEventListener("scroll", handleScroll);
    window.addEventListener("resize", checkDesktop);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", checkDesktop);
    };
  }, []);

  // Added 'icon' property to navLinks for the bottom bar
  const navLinks = [
    { name: "Home", href: "/", icon: Home },
    { name: "Products", href: "/products", icon: Package },
    { name: "Blog", href: "/blog", icon: BookOpen },
    { name: "About", href: "/about", icon: Info },
    { name: "Contact", href: "/contact", icon: Mail },
  ];

  return (
    <>
      {/* --- MAIN NAVBAR (Desktop Links + Mobile Logo) --- */}
      <motion.nav
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-all duration-300 px-6 py-4",
          isScrolled ? "py-2" : "py-4"
        )}
      >
        {/* Changed w-full to w-fit on mobile to keep logo compact, matches desktop style */}
        <div className="w-fit md:w-fit mx-auto px-6 flex items-stretch justify-between gap-4">

          {/* 1. Logo Section */}
          <div ref={logoRef} className="contents">
          {isDesktop ? (
            <GlassSurface
              width="auto"
              height="auto"
              borderRadius={50}
              borderWidth={isScrolled ? 0.07 : 0}
              backgroundOpacity={0}
              opacity={isScrolled ? 0.93 : 0}
              className={cn("px-6 py-2 transition-all duration-300 dark:!bg-white", logoTone === "dark" && "!bg-white")}
              id="navbar-logo-surface"
            >
              <Link href="/" data-nav-logo className="flex items-center gap-2 group">
                <div className="relative h-14 w-20">
                  <AnimatedLogo
                    width={80}
                    height={56}
                    className="w-full h-full transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              </Link>
            </GlassSurface>
          ) : (
            <div className={cn(
              "px-0 py-0 transition-all duration-300 rounded-full backdrop-blur-md border border-white/20 dark:border-white/10",
              logoTone === "dark" ? "bg-white" : "bg-white/10 dark:bg-black/10"
            )}>
              <Link href="/" data-nav-logo className="flex items-center gap-2 group">
                <div className="relative h-10 w-16 my-3 mx-4 py-0.5">
                  <AnimatedLogo
                    width={96}
                    height={64}
                    className="w-full h-full transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              </Link>
            </div>
          )}
          </div>

          {/* REMOVED: Mobile Menu Button (Hamburger) */}

          {/* 2. Desktop Navigation Section (UNCHANGED - STRICTLY PRESERVED) */}
          <GlassSurface
            width="auto"
            height="auto"
            borderRadius={50}
            borderWidth={isScrolled ? 0.07 : 0}
            backgroundOpacity={0}
            opacity={isScrolled ? 0.93 : 0}
            className="hidden md:flex flex-1 px-6 py-2 items-center justify-center gap-8 transition-all duration-300"
            id="navbar-content-surface"
          >
            <div
              ref={desktopLinksRef}
              className="flex items-center space-x-8 relative"
              onMouseLeave={() => setHoveredLink(null)}
            >
              {navLinks.map((link, i) => (
                <Link
                  key={link.name}
                  href={link.href}
                  className="group"
                  onMouseEnter={() => setHoveredLink(link.href)}
                >
                  <div
                    data-nav-item
                    data-backdrop={desktopTones[i] ?? undefined}
                    style={accentFor(desktopTones[i])}
                    className={`relative inline-flex items-center justify-center px-4 py-2 text-sm font-medium transition-colors hover:text-brand-accent dark:hover:text-brand-accent ${pathname === link.href ? "text-brand-accent" : textFor(desktopTones[i])
                      }`}
                  >
                    {pathname === link.href && isDesktop && (
                      <motion.div
                        layoutId="active-nav-pill"
                        className="absolute inset-0 -z-10"
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                      >
                        <GlassSurface
                          width="100%"
                          height="100%"
                          borderRadius={50}
                          borderWidth={0}
                          backgroundOpacity={0}
                          opacity={0.2}
                          blur={5}
                          className="w-full h-full"
                        />
                      </motion.div>
                    )}
                    {hoveredLink === link.href && (
                      <motion.div
                        layoutId="hover-nav-pill"
                        className="absolute inset-0 -z-10"
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                      >
                        <GlassSurface
                          width="100%"
                          height="100%"
                          borderRadius={50}
                          borderWidth={0}
                          backgroundOpacity={0}
                          opacity={0.15}
                          blur={5}
                          className="w-full h-full"
                        />
                      </motion.div>
                    )}
                    {tx(link.name)}
                  </div>
                </Link>
              ))}
              <ThemeToggle />

            </div>
          </GlassSurface>
        </div>
      </motion.nav>

      {/* --- NEW: MOBILE BOTTOM NAVIGATION (Transparent) --- */}
      <div
        ref={mobileBarRef}
        className="md:hidden fixed bottom-6 left-0 right-0 z-50 px-4"
      >
        <GlassSurface
          width="100%"
          height="auto"
          borderRadius={24}
          borderWidth={0.05}        // Thin border
          backgroundOpacity={0}     // Transparent
          blur={15}                 // Frosted effect
          className="flex items-center justify-between px-2 py-3 shadow-lg"
        >
          {navLinks.map((link, i) => {
            const isActive = pathname === link.href;
            const Icon = link.icon;

            return (
              <Link
                key={link.name}
                href={link.href}
                className="relative flex-1 flex flex-col items-center gap-1 group"
              >
                <motion.div
                  initial={false}
                  animate={{
                    scale: isActive ? 1.1 : 1,
                    y: isActive ? -4 : 0
                  }}
                  data-nav-item
                  data-backdrop={mobileTones[i] ?? undefined}
                  className={cn(
                    "flex flex-col items-center transition-colors duration-300",
                    isActive
                      ? activeFor(mobileTones[i])
                      : mutedFor(mobileTones[i])
                  )}
                >
                  <Icon className="w-6 h-6 stroke-[1.5]" />
                  <span className="text-[10px] font-bold uppercase tracking-tighter">
                    {tx(link.name)}
                  </span>
                </motion.div>

                {isActive && (
                  <motion.div
                    layoutId="active-indicator"
                    className="absolute -bottom-1 w-1 h-1 bg-[#FE5C02] rounded-full"
                    transition={{ type: "spring", stiffness: 350, damping: 25 }}
                  />
                )}
              </Link>
            );
          })}

          {/* Vertical Divider */}
          <div
            className={cn(
              "h-8 w-[1px] mx-1",
              mobileTones[2] === "dark" ? "bg-white/15" : mobileTones[2] === "light" ? "bg-black/10" : "bg-black/10 dark:bg-white/10"
            )}
          />

          {/* Theme Toggle in Bottom Bar */}
          <div className="flex-1 flex justify-center">
            <ThemeToggle />
          </div>
        </GlassSurface>
      </div>
    </>
  );
};

export default Navbar;