import type { NextConfig } from "next";

/**
 * Frontend ↔ Backend wiring:
 * The Next.js SPA (repo root) proxies /api/v1/*, /api/schema/* and /api/docs
 * to the independent Django backend via beforeFiles rewrites — the browser
 * always stays same-origin, so auth cookies and CSRF semantics are simple.
 */
// Local dev starts Django itself; Vercel talks to the deployed Render API.
const DJANGO =
  process.env.DJANGO_INTERNAL_URL ??
  (process.env.VERCEL
    ? "https://designer-portfolio-cms.onrender.com"
    : "http://host.docker.internal:8000");

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    // CMS content may contain remote image URLs (Google Drive direct links,
    // external CDNs). Local /uploads/… paths keep using the built-in loader.
    remotePatterns: [
      { protocol: "https", hostname: "drive.google.com" },
      { protocol: "https", hostname: "drive.usercontent.google.com" },
      { protocol: "https", hostname: "drive.googleusercontent.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "lh4.googleusercontent.com" },
      { protocol: "https", hostname: "lh5.googleusercontent.com" },
      { protocol: "https", hostname: "lh6.googleusercontent.com" },
    ],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60,
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  poweredByHeader: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/api/v1/:path*", destination: `${DJANGO}/api/v1/:path*` },
        { source: "/api/schema/:path*", destination: `${DJANGO}/api/schema/:path*` },
        { source: "/api/schema", destination: `${DJANGO}/api/schema` },
        { source: "/api/docs/:path*", destination: `${DJANGO}/api/docs/:path*` },
        { source: "/api/docs", destination: `${DJANGO}/api/docs` },
      ],
      // afterFiles = only when no committed/public file matches. On Vercel the
      // filesystem is read-only, so newly uploaded media is served by Django.
      afterFiles: [
        { source: "/uploads/:path*", destination: `${DJANGO}/uploads/:path*` },
      ],
      fallback: [],
    };
  },
};

export default nextConfig;
