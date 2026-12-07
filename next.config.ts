import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg"],
  async rewrites() {
    if (process.env.NEXT_PUBLIC_OPS_API_BASE) return [];
    return [
      {
        source: "/v2/ops/:path*",
        destination: "/api/ops/:path*",
      },
    ];
  },
};

export default nextConfig;
