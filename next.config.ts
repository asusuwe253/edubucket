import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Mode standalone hanya untuk build Docker (lihat deploy/Dockerfile).
  // Build normal (next start) tidak memakai standalone.
  ...(process.env.BUILD_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  // Type-check dijalankan terpisah: `bunx tsc --noEmit`
  // (server sandbox dibatasi 1 GiB RAM; fase TS saat build memicu OOM).
  typescript: { ignoreBuildErrors: true },
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
