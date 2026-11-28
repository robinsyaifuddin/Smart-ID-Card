import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false, // Mematikan double-render react di development agar 2x lebih cepat
  poweredByHeader: false,
  compress: false,
  typescript: {
    ignoreBuildErrors: true, // Tidak blocking saat dev hot-reload
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "leaflet"],
  },
  devIndicators: false,
};

export default nextConfig;
