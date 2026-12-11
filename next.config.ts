import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Served at nycnow.app/pitstop (hub proxy). proxy.ts maps the standalone domain root onto it.
  basePath: "/pitstop",
  cacheComponents: true,
  partialPrefetching: true,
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
