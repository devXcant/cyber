import { Queue, Worker, type ConnectionOptions, type Job, type Processor } from "bullmq";
import { env } from "@cinder/config";

export const QUEUES = {
  mail: "cinder-mail",
  ingest: "cinder-ingest",
  verify: "cinder-verify",
  jobs: "cinder-jobs",
  reports: "cinder-reports",
  ai: "cinder-ai",
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

const queues = new Map<string, Queue>();

function connection(): ConnectionOptions | null {
  const raw = env().redisUrl;
  if (!raw) return null;
  const parsed = new URL(raw);
  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    username: parsed.username || undefined,
    password: parsed.password || undefined,
    maxRetriesPerRequest: null,
  };
}

export function queue(name: QueueName): Queue | null {
  const conn = connection();
  if (!conn) return null;
  const existing = queues.get(name);
  if (existing) return existing;
  const created = new Queue(name, { connection: conn });
  queues.set(name, created);
  return created;
}

export async function enqueue(name: QueueName, payload: unknown): Promise<boolean> {
  const q = queue(name);
  if (!q) return false;
  await q.add(name, payload, {
    removeOnComplete: 200,
    removeOnFail: 200,
    attempts: 5,
    backoff: { type: "exponential", delay: 4000 },
  });
  return true;
}

export function work<T>(name: QueueName, processor: Processor<T>): Worker<T> | null {
  const conn = connection();
  if (!conn) return null;
  return new Worker<T>(name, processor, { connection: conn, concurrency: 2 });
}

export async function redisReady(): Promise<boolean> {
  return Boolean(connection());
}

export type { Job };
