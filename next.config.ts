import type { NextConfig } from "next";

// Plan pages are prerendered from the template dataset at build time; the home
// and login pages render per request (they read the session cookie and the
// query string). Cache Components / Partial Prerendering is left off
// so unknown plan ids get a real 404 (see `dynamicParams` in plans/[id]).
// `standalone` output bundles a minimal Node server for the Docker image.
const nextConfig: NextConfig = {
  output: "standalone",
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
