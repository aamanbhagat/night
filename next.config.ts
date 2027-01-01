import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  output: "standalone",
  serverExternalPackages: ["firebase-admin"],
};

export default nextConfig;
