import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: [
    "@cinder/db",
    "@cinder/auth",
    "@cinder/types",
    "@cinder/config",
    "@cinder/security",
    "@cinder/policy",
    "@cinder/protocol",
    "@cinder/mail",
    "@cinder/queue",
    "@cinder/objects",
    "@cinder/ai",
  ],
  serverExternalPackages: ["postgres", "redis", "resend", "bullmq", "ioredis", "@aws-sdk/client-s3"],
  async redirects() {
    return [
      { source: "/playbooks", destination: "/guide/playbooks", permanent: false },
      { source: "/host", destination: "/lab/host", permanent: false },
      { source: "/operator", destination: "/lab/operator", permanent: false },
      { source: "/engage", destination: "/lab/cases", permanent: false },
      { source: "/engage/:id", destination: "/lab/cases/:id", permanent: false },
    ];
  },
};

export default nextConfig;
