import type { NextConfig } from "next";

/**
 * Header keamanan dasar untuk semua halaman. HTTPS sendiri diatur saat deployment
 * (misalnya Vercel atau reverse proxy Nginx dengan sertifikat SSL); HSTS di bawah
 * meminta browser selalu memakai HTTPS setelah situs pernah dibuka lewat HTTPS.
 */
/**
 * Content-Security-Policy: hanya memuat skrip, gaya, gambar, dan font dari situs ini sendiri.
 * 'unsafe-inline' dibutuhkan skrip inline Next.js; 'unsafe-eval' hanya saat pengembangan (React dev).
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const HEADER_KEAMANAN = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: HEADER_KEAMANAN }];
  },
  partialPrefetching: true,
  experimental: {
    // proxy.ts menyalin isi request ke memori, bawaannya hanya 10 MB. Satu pengajuan bisa
    // berisi 3 PDF x 10 MB, jadi batas dinaikkan agar unggahan besar tidak terpotong.
    proxyClientMaxBodySize: "35mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
