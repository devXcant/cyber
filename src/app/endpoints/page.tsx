"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type Host = {
  id: string;
  display_id: string;
  name: string;
  status: string;
  last_heartbeat_at: string | null;
  agent_version: string | null;
};

export default function EndpointsPage() {
  const [items, setItems] = useState<Host[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [token, setToken] = useState("");

  const load = () => {
    fetch("/api/v1/hosts", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const body = (await res.json()) as { items: Host[] };
        setItems(body.items ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "failed"));
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const res = await fetch("/api/v1/hosts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(body.error ?? "create failed");
      return;
    }
    setName("");
    load();
  };

  const enroll = async (hostId: string) => {
    const res = await fetch("/api/v1/agents/enroll/challenge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hostId }),
    });
    const body = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
    if (!res.ok) {
      setError(body.error ?? "challenge failed");
      return;
    }
    setToken(body.token ?? "");
  };

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Endpoints"
        title="Enrolled hosts"
        body="Create a host, issue an enrollment challenge, run the Rust or Node agent with that token. Heartbeat is last seen from the real process."
      />
      {error ? <div className="text-volcanic text-[13px] mb-4">{error}</div> : null}
      <form onSubmit={create} className="flex gap-2 mb-6">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Host name"
          className="h-9 flex-1 max-w-[360px] px-3 bg-void border border-line text-[13px] outline-none"
        />
        <button type="submit" className="h-9 px-4 border border-frost text-[11px] uppercase tracking-[0.06em]">
          Register host
        </button>
      </form>
      {token ? (
        <div className="mb-6 border border-line px-4 py-3 font-mono text-[12px] break-all">{token}</div>
      ) : null}
      <div className="border border-line">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-[13px] text-smoke">No hosts.</div>
        ) : (
          items.map((row) => (
            <div key={row.id} className="px-4 py-3 border-t border-line first:border-t-0">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[12px] text-smoke">{row.display_id}</div>
                  <div className="text-[14px]">{row.name}</div>
                  <div className="text-[12px] text-smoke">
                    {row.status}
                    {row.agent_version ? ` · agent ${row.agent_version}` : ""}
                    {row.last_heartbeat_at ? ` · seen ${row.last_heartbeat_at}` : " · no heartbeat"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => enroll(row.id)}
                  className="h-8 px-3 border border-frost text-[11px] uppercase tracking-[0.06em]"
                >
                  Enroll token
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
