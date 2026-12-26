"use client"

import { motion } from "framer-motion"
import { ArrowUp, ArrowUpRight, Facebook, Instagram, Linkedin, ShieldCheck, Twitter, Youtube } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import FooterWordmark from "@/components/FooterWordmark"
import { factoryAddress, registeredOffice } from "@/data/companyLocations"
import { isCertificateValid, isoCertificate } from "@/data/certifications"
import { msg } from "@/data/hindi"
import { useLanguage } from "@/context/LanguageContext"
import { useSettings } from "@/context/SettingsContext"
import { cn } from "@/lib/utils"

const focusRing = "rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FEC600]"
/**
 * Underline that pours in from the left on hover and drains to the right. A pseudo-element, not a
 * background gradient: the navbar reads backgrounds to choose its text colour.
 */
const pour = "relative inline-block pb-1 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-right after:scale-x-0 after:bg-[#FEC600] after:transition-transform after:duration-500 after:ease-out hover:after:origin-left hover:after:scale-x-100 motion-reduce:after:transition-none"

const languages = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी" },
] as const

export default function Footer() {
  const { settings } = useSettings()
  const { language, setLanguage, t, tx } = useLanguage()
  const pathname = usePathname()
  const contact = settings.contact
  const phone = contact.phone || "+91 7909071165"

  const emails: Array<{ label: string; value: string }> = []
  for (const [role, address] of [
    ["enquiries", contact.email || "accounts@astermedicines.com"],
    ["careers", contact.hrEmail],
    ["support", contact.supportEmail],
  ]) {
    const value = address?.trim()
    if (!value || emails.some(email => email.value.toLowerCase() === value.toLowerCase())) continue
    emails.push({ label: /^accounts@/i.test(value) ? "accounts" : role!, value })
  }

  const socialLinks = [
    { icon: Facebook, href: settings.social.facebook, label: "Facebook" },
    { icon: Twitter, href: settings.social.twitter, label: "Twitter" },
    { icon: Instagram, href: settings.social.instagram, label: "Instagram" },
    { icon: Linkedin, href: settings.social.linkedin, label: "LinkedIn" },
    { icon: Youtube, href: settings.social.youtube, label: "YouTube" },
  ].filter(link => link.href) // Only show links that are set

  const isoValid = isCertificateValid(isoCertificate)

  const navLinks = [
    { label: msg("Home"), href: "/" },
    { label: msg("About Us"), href: "/about" },
    { label: msg("Products"), href: "/products" },
    { label: msg("Blog"), href: "/blog" },
    { label: msg("Batch & Quality Check"), href: "/product-issues" },
    ...(isoValid ? [{ label: msg("Quality & Certifications"), href: "/quality" }] : []),
    { label: msg("Contact"), href: "/contact" },
    { label: msg("Privacy Policy"), href: "/privacy-policy" },
  ]

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
  }

  return (
    <footer data-nav-tone="dark" className="relative overflow-clip bg-[#0A0F5C] text-white selection:bg-[#FEC600] selection:text-[#0A0F5C]">
      <div className="mx-auto max-w-7xl px-6 pb-32 pt-16 md:pb-10 lg:px-8 lg:pt-24">
        {/* Phone and email come first: they are what people scroll down here for. */}
        <div className="grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="min-w-0">
            <a href={"tel:" + phone.replace(/[^\d+]/g, "")} className={cn("group block w-fit max-w-full", focusRing)}>
              <span className="block text-base text-white/80">{t("footer.phone")}</span>
              <span className="mt-1 block whitespace-nowrap font-display text-[min(11.5vw,6.25rem)] font-bold leading-[1.1] tracking-tight transition-colors duration-300 [font-variant-numeric:lining-nums] group-hover:text-[#FEC600]">
                {phone}
              </span>
            </a>
            <ul className="mt-8 flex flex-col gap-x-12 gap-y-5 sm:flex-row sm:flex-wrap">
              {emails.map(email => (
                <li key={email.value} className="min-w-0">
                  <span className="block text-sm text-white/80">{t("footer." + email.label)}</span>
                  <a href={"mailto:" + email.value} className={cn("mt-1 pt-1 text-lg font-medium [overflow-wrap:anywhere] sm:text-xl", pour, focusRing)}>
                    {email.value}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <p className="max-w-sm text-pretty font-display text-2xl font-medium leading-snug">
            {t("footer.tagline")} <span className="whitespace-nowrap text-[#FEC600]">{t("footer.trusted")}</span>
          </p>
        </div>

        <div className="mt-14 grid gap-12 border-t border-white/20 pt-12 md:grid-cols-2 lg:mt-20 lg:grid-cols-[1.25fr_1.25fr_1fr] lg:gap-16">
          <nav aria-labelledby="footer-explore">
            <h2 id="footer-explore" className="font-display text-2xl font-bold">{t("footer.explore")}</h2>
            <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-1">
              {navLinks.map(link => (
                <li key={link.href}>
                  <Link href={link.href} aria-current={pathname === link.href ? "page" : undefined} className={cn("inline-flex min-h-11 items-center", focusRing)}>
                    <span className={cn(pour, "text-white/90 hover:text-white ", pathname === link.href && "text-white after:scale-x-100")}>{tx(link.label)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="font-display text-2xl font-bold">{t("footer.contact_title")}</h2>
            <address className="mt-6 text-pretty space-y-5 not-italic leading-relaxed text-white/80">
              <p><strong className="block font-semibold text-white">{t("footer.office")}</strong>{contact.registeredOffice || registeredOffice}</p>
              <p><strong className="block font-semibold text-white">{t("footer.factory")}</strong>{contact.address || factoryAddress}</p>
              {contact.mapLink && (
                <a href={contact.mapLink} target="_blank" rel="noopener noreferrer" className={cn("inline-flex min-h-11 items-center gap-1.5 font-medium text-[#FEC600] underline underline-offset-4", focusRing)}>
                  {t("footer.map")}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </address>
          </div>

          <div className="flex flex-wrap gap-x-16 gap-y-10 md:col-span-2 lg:col-span-1 lg:flex-col">
            {socialLinks.length > 0 && (
              <div>
                <h2 className="font-display text-2xl font-bold">{t("footer.connect_title")}</h2>
                <ul className="mt-5 flex flex-wrap gap-3">
                  {socialLinks.map(social => (
                    <li key={social.label}>
                      <a href={social.href} target="_blank" rel="noopener noreferrer" aria-label={social.label}
                        className="group relative grid h-12 w-12 place-items-center overflow-hidden rounded-full border border-white/40 transition-colors duration-300 hover:border-[#FEC600] hover:text-[#0A0F5C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FEC600]">
                        <span aria-hidden="true" className="absolute inset-0 translate-y-full bg-[#FEC600] transition-transform duration-300 ease-out group-hover:translate-y-0 motion-reduce:transition-none" />
                        <social.icon className="relative h-5 w-5" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div role="group" aria-labelledby="footer-language">
              <h2 id="footer-language" className="font-display text-2xl font-bold">{t("footer.language")}</h2>
              <div className="mt-5 inline-flex rounded-full border border-white/40 p-1">
                {languages.map(({ code, label }) => (
                  <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => setLanguage(code)}
                    className={cn("relative min-h-11 rounded-full px-5 font-medium transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FEC600]", language === code ? "text-[#0A0F5C]" : "text-white/80 hover:text-white")}>
                    {language === code && (
                      <motion.span layoutId="footer-language-pill" className="absolute inset-0 rounded-full bg-[#FEC600]" transition={{ type: "spring", duration: 0.5, bounce: 0.15 }} />
                    )}
                    <span className="relative">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-20 lg:mt-28"><FooterWordmark /></div>

        <div className="mt-10 flex flex-col gap-6 text-sm text-white/80 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-x-6 gap-y-3 sm:flex-row sm:flex-wrap sm:items-center">
            <p>© {new Date().getFullYear()} {t("footer.rights")}</p>
            <p>CIN U24230BR2008PTC013937</p>
            {isoValid && (
              <Link href="/quality" title={`${isoCertificate.standard}, ${isoCertificate.body}, No. ${isoCertificate.number}`}
                className={cn("inline-flex min-h-11 items-center gap-2 font-medium text-white", focusRing)}>
                <ShieldCheck className="h-5 w-5 text-[#FEC600]" aria-hidden="true" />
                <span className={pour}>{isoCertificate.standard} {tx("Certified")}</span>
              </Link>
            )}
          </div>
          <button type="button" onClick={scrollToTop} className={cn("group inline-flex min-h-12 shrink-0 items-center gap-3 self-start font-medium text-white md:self-auto", focusRing)}>
            {t("footer.back_to_top")}
            <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-full bg-[#FEC600] text-[#0A0F5C]">
              <ArrowUp className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none" aria-hidden="true" />
            </span>
          </button>
        </div>
      </div>
    </footer>
  )
}
