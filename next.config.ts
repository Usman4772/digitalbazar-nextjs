import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  async redirects() {
    return [
      { source: "/dashboard", destination: "/partner/dashboard", permanent: true },
      {
        source: "/dashboard/inventory/new",
        destination: "/partner/inventory/create",
        permanent: true,
      },
      {
        source: "/partner/inventory/new",
        destination: "/partner/inventory/create",
        permanent: true,
      },
      { source: "/dashboard/:path*", destination: "/partner/:path*", permanent: true },
    ];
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
