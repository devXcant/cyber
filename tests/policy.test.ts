import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluate } from "../packages/policy/src/index";

const base = {
  organizationId: "org-1",
  authorizationId: "g-1",
  grantStatus: "ACTIVE",
  grantExpiresAt: new Date(Date.now() + 60_000),
  grantRevokedAt: null,
  grantOrgId: "org-1",
  grantHostId: "host-1",
  hostId: "host-1",
  grantScopes: ["READ_SYSTEM_INFO", "ISOLATE_ENDPOINT"],
  grantKind: "standard",
  requestedScope: "READ_SYSTEM_INFO" as const,
};

test("allows matching live grant", () => {
  const d = evaluate(base);
  assert.equal(d.allow, true);
});

test("denies expired grant", () => {
  const d = evaluate({ ...base, grantExpiresAt: new Date(Date.now() - 1000) });
  assert.equal(d.allow, false);
  assert.match(d.reason, /expired/);
});

test("denies emergency out-of-scope", () => {
  const d = evaluate({
    ...base,
    grantKind: "emergency",
    grantScopes: ["APPLY_APPROVED_PATCH"],
    requestedScope: "APPLY_APPROVED_PATCH",
  });
  assert.equal(d.allow, false);
});

test("denies org mismatch", () => {
  const d = evaluate({ ...base, grantOrgId: "other" });
  assert.equal(d.allow, false);
});
