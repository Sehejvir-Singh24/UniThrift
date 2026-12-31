import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "bwhvbynmqubjwgonsywd.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/payments/fam-status.html",
        destination: "/payments/fam-status",
      },
    ];
  },
};

export default nextConfig;
