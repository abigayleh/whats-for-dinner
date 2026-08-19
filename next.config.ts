import { execSync } from "node:child_process";
import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const gitSha = () => {
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
};

// Netlify exposes the build commit as COMMIT_REF; fall back to the local checkout.
const release = process.env.SENTRY_RELEASE || process.env.COMMIT_REF || gitSha();
const sentryEnabled = Boolean(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN);
const uploadSourceMaps = sentryEnabled && Boolean(process.env.SENTRY_AUTH_TOKEN);

const nextConfig: NextConfig = {
  ...(release ? { env: { NEXT_PUBLIC_SENTRY_RELEASE: release } } : {}),
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
        pathname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
        pathname: "**",
      },
    ],
  },
};

// Without a DSN the build is untouched; without an auth token nothing is uploaded.
export default sentryEnabled
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG || "whatstheplaninc",
      project: process.env.SENTRY_PROJECT || "fork-yeah",
      silent: true,
      telemetry: false,
      disableLogger: true,
      sourcemaps: { disable: !uploadSourceMaps },
      release: { name: release || undefined, create: uploadSourceMaps, finalize: uploadSourceMaps },
      ...(uploadSourceMaps ? { authToken: process.env.SENTRY_AUTH_TOKEN } : {}),
    })
  : nextConfig;
