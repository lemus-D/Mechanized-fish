import type { NextConfig } from "next";

/** Sub-path the site is served from, e.g. "/Mechanized-fish" on GitHub Pages. Empty for local development. */
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // GitHub Pages only serves static files.
  output: "export",
  basePath,
  // Emit feed/index.html so /feed/ resolves on a plain file host.
  trailingSlash: true,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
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
