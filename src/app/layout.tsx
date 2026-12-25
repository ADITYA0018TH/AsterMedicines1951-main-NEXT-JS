import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Devanagari, Playfair_Display, Roboto_Slab, Saira_Stencil_One } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";
import { siteName, siteUrl } from "@/lib/pageMetadata";
import VisitorTracker from "@/components/VisitorTracker";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import { LanguageProvider } from "@/context/LanguageContext";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const robotoSlab = Roboto_Slab({
  subsets: ["latin"],
  variable: "--font-roboto-slab",
  display: "swap",
});

// Hindi text. Not preloaded: the browser fetches it only when Devanagari appears on the page.
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-devanagari",
  display: "swap",
  preload: false,
});

const sairaStencil = Saira_Stencil_One({
  weight: '400',
  subsets: ["latin"],
  variable: "--font-saira-stencil",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#FE5C02",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteName, template: `%s | ${siteName}` },
  description: "Pharmaceutical manufacturing in Hajipur, Bihar, with a registered office in Patna.",

  authors: [{ name: "Aster Medicines Pvt Ltd", url: "https://astermedicines.com" }],
  creator: "Aster Medicines Pvt Ltd",
  publisher: "Aster Medicines Pvt Ltd",

  other: {
    "geo.region": "IN-BR",
    "geo.placename": "Hajipur, Bihar",
    "geo.position": "25.6888;85.2166",
    "ICBM": "25.6888, 85.2166",
    "business:contact_data:street_address": "Plot No E/4, Industrial Area",
    "business:contact_data:locality": "Hajipur",
    "business:contact_data:postal_code": "844101",
    "business:contact_data:country_name": "India",
    "business:contact_data:phone_number": "+91-9934006655",
    "business:contact_data:email": "accounts@astermedicines.com",
  },

  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/icon.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png' },
    ],
  },

  category: 'pharmaceutical',

  appleWebApp: {
    title: 'Aster Medicines',
    statusBarStyle: 'black-translucent',
    startupImage: [
      '/icon.png',
    ],
  },

  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${playfair.variable} ${robotoSlab.variable} ${sairaStencil.variable} ${devanagari.variable}`}>
      <body suppressHydrationWarning>
        <GoogleAnalytics />
        <Providers>
          <LanguageProvider>
            <VisitorTracker />
            {children}
          </LanguageProvider>
        </Providers>
      </body>
    </html>
  );
}