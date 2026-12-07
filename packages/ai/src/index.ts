import { env } from "@cinder/config";
import { COMMAND_TYPES, type CommandType } from "@cinder/types";

export const AI_VERSION = "cinder-gemini-0.2.0";

const MODELS = ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-flash-latest", "gemini-3.6-flash"];

export type InvestigationContext = {
  incident: {
    displayId: string;
    title: string;
    severity: string;
    status: string;
    source: string;
  };
  caseTitle: string;
  assets: string[];
  vulns: { cve: string; title: string; severity: string }[];
  findings: { title: string; kind: string; detail: string }[];
  signals: { title: string; source: string; cves: string[] }[];
};

export type InvestigationPlan = {
  summary: string;
  severity: string;
  confidence: number;
  hypothesis: string;
  findings: { kind: string; title: string; detail: string }[];
  requestedCommands: CommandType[];
  recommendedScopes: string[];
  responsePlan: { step: number; action: string; risk: string; requiresApproval: boolean }[];
  model: string;
  version: string;
};

export function geminiConfigured(): boolean {
  return Boolean(env().geminiApiKey);
}

export function allowedCommands(values: unknown): CommandType[] {
  if (!Array.isArray(values)) return [];
  const out: CommandType[] = [];
  for (const value of values) {
    if (typeof value === "string" && (COMMAND_TYPES as readonly string[]).includes(value)) {
      out.push(value as CommandType);
    }
  }
  return [...new Set(out)];
}

function systemPrompt(): string {
  return [
    "You are Cinder's incident investigator.",
    "Consent-first. White-hat. You never invent exploits, payloads, or unauthorized access.",
    "You only recommend typed Cinder commands from this closed list:",
    COMMAND_TYPES.join(", "),
    "You cannot grant yourself access, disable audit, change policy, or execute on a host.",
    "Containment happens only after a human ALLOW on a signed grant.",
    "Return JSON only with keys:",
    "summary, severity, confidence, hypothesis, findings, requestedCommands, recommendedScopes, responsePlan.",
    "findings is [{kind,title,detail}]. responsePlan is [{step,action,risk,requiresApproval}].",
    "confidence is 0..1. severity is critical|high|medium|low|info.",
    "risk is low|medium|high|critical. Isolation and restore always requireApproval true.",
  ].join(" ");
}

function parsePlan(raw: string, model: string): InvestigationPlan {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  const json = JSON.parse(start >= 0 ? raw.slice(start, end + 1) : raw) as {
    summary?: string;
    severity?: string;
    confidence?: number;
    hypothesis?: string;
    findings?: { kind?: string; title?: string; detail?: string }[];
    requestedCommands?: unknown;
    recommendedScopes?: unknown;
    responsePlan?: { step?: number; action?: string; risk?: string; requiresApproval?: boolean }[];
  };
  const commands = allowedCommands(json.requestedCommands);
  const scopes = Array.isArray(json.recommendedScopes)
    ? json.recommendedScopes.filter((s): s is string => typeof s === "string")
    : [];
  return {
    summary: json.summary?.trim() || "No summary",
    severity: json.severity?.trim() || "info",
    confidence: Math.min(1, Math.max(0, Number(json.confidence) || 0)),
    hypothesis: json.hypothesis?.trim() || "",
    findings: (json.findings ?? [])
      .filter((f) => f.title)
      .map((f) => ({
        kind: f.kind?.trim() || "note",
        title: f.title?.trim() || "finding",
        detail: f.detail?.trim() || "",
      })),
    requestedCommands: commands,
    recommendedScopes: scopes,
    responsePlan: (json.responsePlan ?? []).map((step, i) => ({
      step: step.step ?? i + 1,
      action: step.action?.trim() || "",
      risk: step.risk?.trim() || "medium",
      requiresApproval: step.requiresApproval !== false,
    })),
    model,
    version: AI_VERSION,
  };
}

async function generate(model: string, prompt: string): Promise<string> {
  const key = env().geminiApiKey;
  if (!key) throw new Error("GEMINI_API_KEY missing");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  let last = `gemini ${model} failed`;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt() }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    if (res.status === 503) {
      last = "Gemini is overloaded. Wait a few seconds and run Investigate again.";
      await new Promise((resolve) => setTimeout(resolve, 2500 * (attempt + 1)));
      continue;
    }
    if (res.status === 404) {
      throw new Error(`model ${model} unavailable`);
    }
    if (!res.ok) {
      throw new Error(body.error?.message ?? `gemini ${res.status}`);
    }
    const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (!text.trim()) throw new Error("gemini returned empty");
    return text;
  }
  throw new Error(last);
}

export async function planInvestigation(ctx: InvestigationContext): Promise<InvestigationPlan> {
  const preferred = env().geminiModel;
  const models = [preferred, ...MODELS.filter((m) => m !== preferred)];
  const prompt = JSON.stringify(ctx);
  let last = "no model tried";
  for (const model of models) {
    try {
      const raw = await generate(model, prompt);
      return parsePlan(raw, model);
    } catch (err) {
      last = err instanceof Error ? err.message : "gemini failed";
    }
  }
  throw new Error(last);
}
