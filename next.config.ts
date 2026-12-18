import type { NextConfig } from "next";

// Static export: the whole app is plain HTML/JS/CSS that any static host
// can serve (GitHub Pages, Vercel, Netlify, S3...). BASE_PATH is set by the
// GitHub Pages workflow because the site lives under /<repo-name>.
const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.BASE_PATH || undefined,
  images: { unoptimized: true },
};

export default nextConfig;
