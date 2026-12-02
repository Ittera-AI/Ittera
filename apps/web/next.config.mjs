import path from "path";
import { fileURLToPath } from "url";

// This directory is always `apps/web` (where this config lives). Stops Turbopack from guessing
// a parent workspace root when multiple `package-lock.json` files exist (e.g. under the user profile).
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  turbopack: {
    root: __dirname,
  },
  poweredByHeader: false,

  /** Baseline security headers for every page and asset. */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },


  /**
   * When the browser calls same-origin `/api/v1/*`, forward to FastAPI so we avoid CORS.
   * - Local Next dev: default target http://127.0.0.1:8000
   * - Docker web image: pass API_PROXY_TARGET=http://api:8000 at build time
   * - Vercel: set API_PROXY_TARGET in the project's environment variables and redeploy
   */
  async rewrites() {
    const target = (process.env.API_PROXY_TARGET || "http://127.0.0.1:8000").replace(/\/$/, "");
    return [
      {
        source: "/api/v1/:path*",
        destination: `${target}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
