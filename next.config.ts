import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The local SQLite driver (@libsql) ships native binaries. It is only used by
  // the local dev server, so keep it out of the Cloudflare Worker bundle.
  serverExternalPackages: ["@libsql/client"],
  outputFileTracingExcludes: {
    "*": [
      "**/node_modules/@libsql/**",
      "**/node_modules/@neon-rs/**",
      "**/node_modules/libsql/**",
    ],
  },
};

export default nextConfig;
