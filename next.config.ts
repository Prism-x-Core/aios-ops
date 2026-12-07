import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg"],
  async rewrites() {
    const mode = process.env.NEXT_PUBLIC_OPS_API_MODE ?? "mock";
    if (mode !== "mock") return [];
    return [
      {
        source: "/v2/ops/:path*",
        destination: "/api/mock/v2/ops/:path*",
      },
    ];
  },
};

export default nextConfig;
