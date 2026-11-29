import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");

// Secrets live in the repo-root .env.local, shared by every app. Variables already set
// in the environment (e.g. on Vercel) win, because loadEnvFile never overwrites.
for (const f of [".env.local", ".env"]) {
  const p = path.join(root, f);
  if (existsSync(p)) process.loadEnvFile(p);
}

const config: NextConfig = {
  transpilePackages: ["@cheddar/db", "@cheddar/engine", "@cheddar/exchange"],
  serverExternalPackages: ["@electric-sql/pglite", "pg", "embedded-postgres"],
  turbopack: { root },
  poweredByHeader: false,
  // Files read at runtime: the market icon list and the markdown pages.
  outputFileTracingIncludes: { "/**": ["./public/market-icons/**/*", "./content/**/*"] },
  agentRules: false,
  async headers() {
    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    ];
    return [
      { source: "/:path*", headers: common },
      {
        source: "/((?!embed/).*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
      {
        source: "/embed/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors *; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
    ];
  },
};

export default config;
