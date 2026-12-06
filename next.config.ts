import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Saved reports are read from disk at request time; make sure they ship with the server bundle.
  outputFileTracingIncludes: {
    "/": ["./data/snapshots/**/*"],
    "/snapshot/[address]": ["./data/snapshots/**/*"],
  },
};

export default nextConfig;
