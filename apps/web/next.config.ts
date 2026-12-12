import type { NextConfig } from "next";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeAppBasePath } from "@artduo/contracts";

const appDirectory = dirname(fileURLToPath(import.meta.url));
const basePath = normalizeAppBasePath(process.env.ARTDUO_BASE_PATH ?? process.env.NEXT_PUBLIC_ARTDUO_BASE_PATH ?? "");

const nextConfig: NextConfig = {
  devIndicators: false,
  // On the shared origin, release the webpack heap before type checking and
  // prerender one page at a time. Leave ordinary builds and development alone.
  ...(process.env.ARTDUO_LOW_MEMORY_BUILD === "1" && {
    experimental: { webpackBuildWorker: true, cpus: 1, staticGenerationMaxConcurrency: 1 },
  }),
  basePath,
  env: { NEXT_PUBLIC_ARTDUO_BASE_PATH: basePath },
  distDir: process.env.ARTDUO_DIST_DIR || ".next",
  outputFileTracingRoot: resolve(appDirectory, "../.."),
  transpilePackages: ["@artduo/contracts", "@artduo/corpus"],
  serverExternalPackages: ["@xenova/transformers", "onnxruntime-node", "sharp"],
  webpack(config) {
    if (process.env.ARTDUO_DISABLE_BUILD_CACHE === "1") config.cache = false;
    return config;
  },
};

export default nextConfig;
