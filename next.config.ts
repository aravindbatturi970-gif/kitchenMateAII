import type { NextConfig } from "next";

// The local SQLite driver (@libsql) ships native binaries. The Cloudflare build
// must keep them out of the Worker bundle (the Worker uses the D1 binding and
// the Linux symlink step fails on Windows). Other hosts, such as Vercel, need
// them in the server trace, because there the app talks to a hosted libSQL URL.
const forCloudflare = !process.env.VERCEL;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["@libsql/client"],
  ...(forCloudflare
    ? {
        outputFileTracingExcludes: {
          "*": [
            "**/node_modules/@libsql/**",
            "**/node_modules/@neon-rs/**",
            "**/node_modules/libsql/**",
          ],
        },
      }
    : {}),
};

export default nextConfig;
