import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

test("local object store writes sha256 sidecar", async () => {
  process.env.DATABASE_URL = process.env.DATABASE_URL || "postgres://127.0.0.1:5432/cinder";
  process.env.OBJECT_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "cinder-obj-"));
  process.env.S3_BUCKET = "";
  process.env.S3_ACCESS_KEY = "";
  process.env.S3_SECRET_KEY = "";
  const { putObject, objectBackend } = await import("../packages/objects/src/index");
  assert.equal(objectBackend(), "local");
  const stored = await putObject("t/a.txt", Buffer.from("cinder"), "text/plain");
  assert.equal(stored.size, 6);
  assert.equal(stored.sha256.length, 64);
  assert.ok(fs.existsSync(path.join(process.env.OBJECT_DIR, "t/a.txt")));
});
