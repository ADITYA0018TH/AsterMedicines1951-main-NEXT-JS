"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, Home, Info, Mail, Package, Phone } from "lucide-react";
import AnimatedLogo from "./AnimatedLogo";
import ThemeToggle from "./ThemeToggle";
import { msg } from "@/data/hindi";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import { useScrollAway } from "@/hooks/use-scroll-away";
import { cn } from "@/lib/utils";

const navLinks = [
  { name: msg("Home"), href: "/", icon: Home },
  { name: msg("Products"), href: "/products", icon: Package },
  { name: msg("Blog"), href: "/blog", icon: BookOpen },
  { name: msg("About"), href: "/about", icon: Info },
  { name: msg("Contact"), href: "/contact", icon: Mail },
];

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#8FD3FF]";
/** Periwinkle edge plus soft shadow: shows on white, black and navy pages alike. */
const shell = "shadow-[0_0_0_1px_rgba(132,142,226,0.45),0_10px_30px_-6px_rgba(10,15,92,0.45)]";

// The capsule opens itself once per visit, not again on every page change.
let introPlayed = false;

/**
 * A capsule: white half with the logo, navy half with the links. It closes while the visitor reads
 * down the page and opens again on scroll up, hover, focus or a tap on "Menu". It is opaque, so its
 * text stays readable over any page. Phones get the short capsule on top and the links in a bottom bar.
 */
const Navbar = () => {
  const pathname = usePathname();
  const { t, tx } = useLanguage();
  const { settings } = useSettings();
  const away = useScrollAway();
  const reduceMotion = useReducedMotion();
  const [held, setHeld] = useState(false); // pointer or keyboard focus is on the capsule
  const [hovered, setHovered] = useState<string | null>(null);
  const [intro] = useState(() => !introPlayed);

  useEffect(() => {
    introPlayed = true;
  }, []);

  // A tap on "Menu" has no pointerleave, and Safari gives buttons no focus: close on the next touch elsewhere.
  const capsule = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!held) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!capsule.current?.contains(event.target as Node)) setHeld(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [held]);

  const open = !away || held;
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  const pillAt = hovered ?? navLinks.find(link => isActive(link.href))?.href;
  const phone = settings.contact.phone || "+91 7909071165";
  const slide = "grid transition-[grid-template-columns] duration-500 ease-[cubic-bezier(0.65,0,0.2,1)] motion-reduce:transition-none";

  return (
    <>
      <motion.nav layoutRoot aria-label={tx("Main menu")} className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3 md:top-4">
        <div
          ref={capsule}
          className={cn("pointer-events-auto flex h-16 overflow-hidden rounded-full bg-[linear-gradient(90deg,#fff_3rem,#0A0F5C_3rem)] md:h-[68px]", shell)}
          onPointerEnter={event => { if (event.pointerType === "mouse") setHeld(true); }}
          onPointerLeave={event => { if (event.pointerType === "mouse") setHeld(false); }}
          onFocus={() => setHeld(true)}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false); }}
        >
          <Link
            href="/"
            className={cn("group relative z-10 flex shrink-0 items-center rounded-full bg-white pl-5 pr-5 shadow-[4px_0_12px_rgba(0,0,0,0.35)] md:pl-6", focusRing)}
          >
            <AnimatedLogo width={80} height={48} className="h-11 w-[72px] transition-transform duration-300 group-hover:scale-105 md:h-12 md:w-20 motion-reduce:transition-none" />
          </Link>

          {/* Navy half: a one-column grid, so it can slide between nothing and its natural width. */}
          <div className={cn("nav-slide", slide, open ? "grid-cols-[1fr]" : "grid-cols-[0fr]", intro && "nav-intro")}>
            <div className="min-w-0 overflow-hidden">
              <div className="flex h-full w-max items-center gap-2 pl-3 pr-2 md:gap-3 md:pl-4">
                <ul className="hidden items-center md:flex lg:gap-1" onMouseLeave={() => setHovered(null)}>
                  {navLinks.map(link => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        aria-current={isActive(link.href) ? "page" : undefined}
                        onMouseEnter={() => setHovered(link.href)}
                        className={cn("relative flex h-11 items-center whitespace-nowrap rounded-full px-4 text-[15px] font-medium transition-colors duration-200 lg:px-5", focusRing, pillAt === link.href ? "text-[#0A0F5C]" : "text-white")}
                      >
                        {pillAt === link.href && (
                          <motion.span
                            layoutId="nav-dose"
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full bg-[#FEC600]"
                            transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 30 }}
                          />
                        )}
                        <span className="relative">{tx(link.name)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <span className="grid h-[25px] w-[57px] place-items-center"><ThemeToggle /></span>
                <a
                  href={"tel:" + phone.replace(/[^\d+]/g, "")}
                  aria-label={`${tx("Call Us")}: ${phone}`}
                  title={phone}
                  className={cn("nav-call group grid h-12 w-12 place-items-center rounded-full bg-white text-[#0A0F5C] transition-colors duration-200 hover:bg-[#FEC600] md:h-[52px] md:w-[52px]", focusRing)}
                >
                  <Phone className="nav-phone h-5 w-5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          {/* What is left showing of the navy half when the capsule is closed. */}
          <div className={cn(slide, "hidden md:grid", open ? "grid-cols-[0fr]" : "grid-cols-[1fr]")}>
            <div className="min-w-0 overflow-hidden">
              <button
                type="button"
                tabIndex={open ? -1 : 0}
                aria-hidden={open}
                onClick={() => setHeld(true)}
                className={cn("flex h-full w-max items-center gap-3 rounded-r-full pl-5 pr-7 text-[15px] font-medium text-white", focusRing)}
              >
                <span aria-hidden="true" className="space-y-1.5">
                  <span className="block h-0.5 w-5 rounded-full bg-[#FEC600]" />
                  <span className="block h-0.5 w-3.5 rounded-full bg-[#FEC600]" />
                </span>
                {tx("Menu")}
              </button>
            </div>
          </div>
        </div>
      </motion.nav>

      <nav aria-label={t("footer.nav_title")} className="fixed inset-x-0 bottom-4 z-50 px-3 md:hidden">
        <ul className={cn("mx-auto flex h-[68px] max-w-md rounded-full bg-[#0A0F5C] px-3", shell)}>
          {navLinks.map(({ name, href, icon: Icon }) => {
            const active = isActive(href);
            return (
              <li key={href} className="min-w-0 flex-1">
                <Link href={href} aria-current={active ? "page" : undefined} className={cn("group relative flex h-full flex-col items-center justify-end rounded-2xl pb-2.5 text-white", focusRing)}>
                  <span className={cn(
                    "absolute grid place-items-center rounded-full transition-transform duration-150 group-active:scale-90",
                    active ? "nav-pop -top-3 h-[50px] w-[50px] bg-[#FEC600] text-[#0A0F5C] shadow-[0_0_0_5px_#0A0F5C]" : "top-2.5 h-7 w-7"
                  )}>
                    <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span className={cn("whitespace-nowrap text-[11px] leading-4", active ? "font-semibold text-[#FEC600]" : "font-medium")}>{tx(name)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <style href="site-navbar" precedence="home">{`
        @media (prefers-reduced-motion: no-preference) {
          .nav-intro { animation: nav-open 0.9s cubic-bezier(0.65, 0, 0.2, 1) 0.35s backwards; }
          .nav-pop { animation: nav-pop 0.5s cubic-bezier(0.3, 1.6, 0.5, 1) backwards; }
          .nav-call:hover .nav-phone { animation: nav-ring 0.5s ease-in-out; }
        }
        @keyframes nav-open { from { grid-template-columns: 0fr; } }
        @keyframes nav-pop { from { transform: translateY(22px) scale(0.4); } }
        @keyframes nav-ring { 20%, 60% { transform: rotate(-16deg); } 40%, 80% { transform: rotate(16deg); } }
      `}</style>
    </>
  );
};

export default Navbar;
