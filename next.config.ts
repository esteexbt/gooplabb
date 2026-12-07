import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Saved reports are read from disk at request time; make sure they ship with the server bundle.
  outputFileTracingIncludes: {
    "/": ["./data/snapshots/**/*"],
    "/snapshot/[address]": ["./data/snapshots/**/*"],
    // Fonts for the share images, read from disk when an image is drawn.
    "/token/[address]/opengraph-image": ["./assets/fonts/**/*"],
    "/token/[address]/card": ["./assets/fonts/**/*"],
    "/token/[address]/twitter-image": ["./assets/fonts/**/*"],
    "/snapshot/[address]/opengraph-image": ["./assets/fonts/**/*", "./data/snapshots/**/*"],
    "/snapshot/[address]/card": ["./assets/fonts/**/*", "./data/snapshots/**/*"],
    "/snapshot/[address]/twitter-image": ["./assets/fonts/**/*", "./data/snapshots/**/*"],
    "/demo/[scenario]/opengraph-image": ["./assets/fonts/**/*"],
    "/demo/[scenario]/card": ["./assets/fonts/**/*"],
    "/demo/[scenario]/twitter-image": ["./assets/fonts/**/*"],
  },
};

export default nextConfig;
