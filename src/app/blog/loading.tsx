import TruckLoader from "@/components/ui/TruckLoader";

// Only the blog renders on every request, so only it gets a loading screen. A root-level
// loading.tsx made every page (home, products, product pages) first paint this loader
// and reveal the real content later, which pushed mobile LCP back by ~0.5 s or more.
export default function Loading() {
    return <TruckLoader />;
}
