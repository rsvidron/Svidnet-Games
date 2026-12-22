import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org" },
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
    ],
  },
  eslint: {
    ignoreDuringBuilds: false,
    dirs: ["app", "components", "lib"],
  },
  experimental: {
    // Default is 1 MB; raised so avatar uploads (<=5 MB) reach the
    // server action instead of being rejected by Next.
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
