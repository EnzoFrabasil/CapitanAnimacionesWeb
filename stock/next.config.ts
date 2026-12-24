import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Las fotos se achican en el navegador antes de subirlas, así que sobra.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  turbopack: {
    root: import.meta.dirname,
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
