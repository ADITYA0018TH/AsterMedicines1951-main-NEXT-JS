import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  output: "standalone",
  async headers() {
    const securityHeaders = [
      // Only this site may put its pages in a frame (blocks clickjacking).
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      {
        key: "Content-Security-Policy",
        value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests",
      },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    ];
    const noIndex = ["/admin/:path*", "/7061452180", "/forgot-password", "/reset-password", "/maintenance"].map(source => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }));
    return [{ source: "/:path*", headers: securityHeaders }, ...noIndex];
  },
  async rewrites() {
    return [
      { source: "/vc", destination: "/api/visiting-card" },
      { source: "/vc/:slug", destination: "/api/visiting-card/:slug" },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
      },
    ],
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "framer-motion",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-select",
      "@radix-ui/react-tabs",
      "recharts",
      "@react-three/drei",
      "@react-three/fiber",
      "lottie-react",
      "gsap",
      "react-ios-liquid-glass",
      "liquid-glass-react",
      "algui",
      "date-fns",
      "@tanstack/react-query",
      "react-day-picker",
      "embla-carousel-react",
      "vaul",
      "sonner",
      "@gsap/react",
      "styled-components",
      "@hookform/resolvers",
      "react-hook-form",
      "input-otp",
      "zod",
    ],
    optimizeCss: true,
  },
  productionBrowserSourceMaps: false,
};

export default nextConfig;
