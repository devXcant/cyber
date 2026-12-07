function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`missing env ${name}`);
  }
  return value;
}

export function env() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }
  return {
    databaseUrl,
    sessionSecret: required("SESSION_SECRET", "cinder-dev-session-secret-not-for-prod"),
    lab: process.env.CINDER_LAB === "1",
    bootstrapEmail: process.env.CINDER_BOOTSTRAP_EMAIL ?? "admin@cinder.local",
    bootstrapPassword: process.env.CINDER_BOOTSTRAP_PASSWORD ?? "cinder-lab-change-me",
    bootstrapOrg: process.env.CINDER_BOOTSTRAP_ORG ?? "Cinder Lab",
    resendApiKey: process.env.RESEND_API_KEY ?? "",
    resendFrom: process.env.RESEND_FROM ?? "",
    redisUrl: process.env.REDIS_URL ?? "",
    appUrl: process.env.APP_URL ?? "http://127.0.0.1:3100",
    s3Endpoint: process.env.S3_ENDPOINT ?? "",
    s3Region: process.env.S3_REGION ?? "auto",
    s3Bucket: process.env.S3_BUCKET ?? "",
    s3AccessKey: process.env.S3_ACCESS_KEY ?? "",
    s3SecretKey: process.env.S3_SECRET_KEY ?? "",
    objectDir: process.env.OBJECT_DIR ?? "data/objects",
    instanceId: process.env.INSTANCE_ID ?? "local",
    geminiApiKey: process.env.GEMINI_API_KEY ?? "",
    geminiModel: process.env.GEMINI_MODEL ?? "gemini-3.5-flash",
    googleCloudProject: process.env.GOOGLE_CLOUD_PROJECT ?? "",
  };
}

export function isLab(): boolean {
  return process.env.CINDER_LAB === "1";
}
