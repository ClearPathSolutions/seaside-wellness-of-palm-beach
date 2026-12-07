import type { NextConfig } from "next";
import { TRAILING_SLASH, canonicalPath } from "./src/lib/routing";

/** Redirect target for the legacy WordPress blog paths, in the site's URL form. */
const BLOG = canonicalPath("/about/blog");

const nextConfig: NextConfig = {
  // Match the WordPress site being replaced, which is slash-canonical and 301s
  // the slashless form. All 69 currently-indexed URLs use the trailing-slash
  // form, so this preserves every one of them across cutover instead of sending
  // each through a redirect.
  //
  // ⚠️ If the portfolio standardises slashless instead, flip TRAILING_SLASH in
  // src/lib/routing.ts — canonicals and the sitemap both derive from it.
  trailingSlash: TRAILING_SLASH,
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 480, 640, 768, 1024, 1280, 1536, 1920],
  },
  poweredByHeader: false,
  // Clarion blog images are served from this domain: Clarion's embed is told
  // (once it verifies this rule) to use /blog-images/<key>, and this hands the
  // same bytes back (no redirect), so the image address and any image-search
  // credit are this site's, not api.clarionlabs.ai.
  async rewrites() {
    return [
      {
        source: "/blog-images/:path*",
        destination: "https://api.clarionlabs.ai/blog/public/image-inline/:path*",
      },
    ];
  },

  async redirects() {
    return [
      // Legacy WordPress paths. Verified against production 2026-08-06:
      //   /category/blog/  → indexed in category-sitemap.xml
      //   /feed/           → returns 200 (RSS)
      //   /author/admin/   → already 404s; rule kept as cheap insurance
      // Dated permalinks were checked and do not exist — not added. /tag/* did exist: see below.
      //
      // Destinations go through canonicalPath: `trailingSlash` normalises
      // incoming requests but does NOT rewrite redirect destinations, so a bare
      // "/about/blog" here produced a two-hop chain
      // (/category/blog/ → /about/blog → /about/blog/).
      { source: "/author/:path*", destination: "/", permanent: true },
      { source: "/category/:path*", destination: BLOG, permanent: true },
      // SEO 86e3ptqxw: the 2025 WordPress site did serve four /tag/ archives (Wayback CDX, tested
      // against www 2026-10-26: all 404). The comment above was right in August and is stale now.
      // The two detox tags have a better home than the blog index; the rest are post archives.
      { source: "/tag/:slug(detox|drug-detox)", destination: canonicalPath("/treatment/detox"), permanent: true },
      { source: "/tag/:path*", destination: BLOG, permanent: true },
      // Production serves a real feed here. Until an RSS route exists in this
      // build, point subscribers at the blog index rather than 404.
      { source: "/feed", destination: BLOG, permanent: true },
      { source: "/comments/feed", destination: BLOG, permanent: true },
      // V0073: the slug said "about-us" but the page is "Our Story". Renamed to
      // match its content; this preserves the old URL, which is indexed.
      {
        source: "/about/about-us",
        destination: canonicalPath("/about/our-story"),
        permanent: true,
      },
      // Timothy Foley left the team (2026-11-09); keep his indexed bio URL from 404ing.
      { source: "/about/timothy-foley", destination: canonicalPath("/about/meet-the-team"), permanent: true },
      { source: "/about/zachary-walter", destination: canonicalPath("/about/meet-the-team"), permanent: true },
      // The old marketplace-boilerplate Terms of Service moved to the portfolio-standard page (2026-10-27).
      { source: "/terms", destination: canonicalPath("/terms-of-service"), permanent: true },
      // Job listings live on ADP Workforce Now. Temporary (307) so browsers
      // and search engines don't cache it, since ADP's URL may change.
      {
        source: "/careers",
        destination:
          "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=e1094ba9-8b93-4f55-9dab-3102a4eaaa49&ccId=9200867085656_2&lang=en_US",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-DNS-Prefetch-Control", value: "on" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          // Deny access to device APIs this site never uses. A CSP is still
          // open (SW-023) because a nonce-based policy would force dynamic
          // rendering and cost the full static generation; the compatible
          // route is a hash-based policy covering the two inline script
          // types (the no-JS marker and the JSON-LD blocks).
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
