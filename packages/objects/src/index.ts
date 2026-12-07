import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "@cinder/config";

export type StoredObject = {
  key: string;
  sha256: string;
  size: number;
  storage: "s3" | "local";
};

function localRoot(): string {
  return path.resolve(env().objectDir);
}

export function objectBackend(): "s3" | "local" {
  const cfg = env();
  return cfg.s3Bucket && cfg.s3AccessKey && cfg.s3SecretKey ? "s3" : "local";
}

export async function putObject(key: string, body: Buffer, contentType: string): Promise<StoredObject> {
  const sha256 = createHash("sha256").update(body).digest("hex");
  const cfg = env();
  if (objectBackend() === "s3") {
    const client = new S3Client({
      region: cfg.s3Region,
      endpoint: cfg.s3Endpoint || undefined,
      forcePathStyle: Boolean(cfg.s3Endpoint),
      credentials: {
        accessKeyId: cfg.s3AccessKey,
        secretAccessKey: cfg.s3SecretKey,
      },
    });
    await client.send(
      new PutObjectCommand({
        Bucket: cfg.s3Bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        ChecksumSHA256: Buffer.from(sha256, "hex").toString("base64"),
      }),
    );
    return { key, sha256, size: body.length, storage: "s3" };
  }
  const dest = path.join(localRoot(), key);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, body);
  fs.writeFileSync(`${dest}.sha256`, sha256);
  return { key, sha256, size: body.length, storage: "local" };
}

export function readLocalObject(key: string): Buffer | null {
  const dest = path.join(localRoot(), key);
  if (!fs.existsSync(dest)) return null;
  return fs.readFileSync(dest);
}
