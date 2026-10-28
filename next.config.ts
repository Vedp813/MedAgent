import type { NextConfig } from "next";

// Security headers on every response (CSP is per-request, in proxy.ts).
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), geolocation=(self)" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Ask and Account used to live under /dashboard (old links, bookmarks, installed PWAs keep working).
  async redirects() {
    return [
      { source: "/dashboard", destination: "/ask", permanent: true },
      { source: "/dashboard/account", destination: "/account", permanent: true },
      { source: "/dashboard/plan", destination: "/plan", permanent: true },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
