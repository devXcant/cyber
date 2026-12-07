import { sendOutbox } from "@cinder/mail";
import { QUEUES, enqueue, redisReady, work, type Job } from "@cinder/queue";
import { ingestAll, ingestOne } from "../../../src/lib/ingest";
import { verifyAction } from "../../../src/lib/server/verify";
import { runInvestigation } from "../../../src/lib/server/investigate";
import type { SourceId } from "../../../src/lib/types";

const INGEST_MS = Number(process.env.CINDER_INGEST_MS ?? 5 * 60 * 1000);

type IngestJob = { force?: boolean; source?: SourceId | null };
type VerifyJob = { actionId?: string; organizationId?: string };
type AiJob = { organizationId?: string; incidentId?: string };

async function flushMail() {
  const out = await sendOutbox(25);
  if (out.sent || out.failed || out.skipped) {
    process.stdout.write(`mail sent ${out.sent} failed ${out.failed} skipped ${out.skipped}\n`);
  }
}

async function runIngest(job: IngestJob) {
  const run = job.source ? await ingestOne(job.source) : await ingestAll(Boolean(job.force));
  process.stdout.write(`ingest ${run.id} ${run.status}\n`);
}

async function handleVerify(job: VerifyJob) {
  if (!job.actionId || !job.organizationId) return;
  const result = await verifyAction(job.actionId, job.organizationId);
  process.stdout.write(`verify ${job.actionId} ${result.ok} ${result.note}\n`);
}

async function main() {
  const redis = await redisReady();
  process.stdout.write(`cinder worker redis=${redis ? "yes" : "no"} bullmq\n`);
  await flushMail();
  await runIngest({ force: false });

  setInterval(() => {
    enqueue(QUEUES.ingest, { force: false }).catch((err) => {
      process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
    });
  }, INGEST_MS);
  setInterval(() => {
    enqueue(QUEUES.mail, {}).catch(() => undefined);
    flushMail().catch((err) => process.stderr.write(`${err instanceof Error ? err.message : err}\n`));
  }, 15_000);

  if (!redis) return;

  work<IngestJob>(QUEUES.ingest, async (job: Job<IngestJob>) => {
    await runIngest(job.data ?? {});
  });
  work(QUEUES.mail, async () => {
    await flushMail();
  });
  work<VerifyJob>(QUEUES.verify, async (job: Job<VerifyJob>) => {
    await handleVerify(job.data ?? {});
  });
  work<AiJob>(QUEUES.ai, async (job: Job<AiJob>) => {
    if (!job.data?.organizationId || !job.data.incidentId) return;
    const result = await runInvestigation({
      organizationId: job.data.organizationId,
      incidentId: job.data.incidentId,
    });
    process.stdout.write(`ai ${result.runId} ${result.status}\n`);
  });
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
  process.exitCode = 1;
});
