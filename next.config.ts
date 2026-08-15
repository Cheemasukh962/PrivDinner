import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@deepgram/react", "@deepgram/agents"],
  serverExternalPackages: ["@deepgram/sdk"],
};

export default nextConfig;
