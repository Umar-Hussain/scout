import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {},
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "www.chess.com" },
      { protocol: "https", hostname: "lichess.org" },
    ],
  },
  serverExternalPackages: [],
};

export default nextConfig;
