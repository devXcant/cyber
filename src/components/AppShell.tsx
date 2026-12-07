"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getPulse, postIngest } from "@/lib/client";
import { fmtTime } from "@/lib/format";
import type { Pulse } from "@/lib/types";
import type { SessionContext } from "@cinder/types";
import { StatusPill } from "./StatusPill";

const NAV = [
  { href: "/", label: "Home", hint: "Situation" },
  { href: "/signals", label: "Intel", hint: "Live breaches" },
  { href: "/watch", label: "Assets", hint: "What we protect" },
  { href: "/cases", label: "Cases", hint: "Paid IR" },
  { href: "/investigate", label: "Investigate", hint: "Gemini plans" },
  { href: "/ops", label: "Ops", hint: "Granted host" },
  { href: "/authorizations", label: "Grants", hint: "Signed access" },
  { href: "/endpoints", label: "Endpoints", hint: "Enrolled hosts" },
];

const ORG = [
  { href: "/actions", label: "Changes" },
  { href: "/evidence", label: "Evidence" },
  { href: "/reports", label: "Reports" },
  { href: "/policies", label: "Policies" },
  { href: "/audit", label: "Audit" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [now, setNow] = useState("--:--:--Z");
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<SessionContext | null>(null);
  const [orgOpen, setOrgOpen] = useState(false);

  useEffect(() => {
    const tick = () => setNow(fmtTime(new Date().toISOString()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let live = true;
    fetch("/api/v1/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const body = (await res.json()) as { user: SessionContext };
        if (live) setMe(body.user);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [path, router]);

  useEffect(() => {
    let live = true;
    const pull = () => {
      getPulse()
        .then((next) => {
          if (live) setPulse(next);
        })
        .catch(() => undefined);
    };
    pull();
    const t = setInterval(pull, 8000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [path]);

  const scanning = Boolean(
    pulse?.ingest.scanning || pulse?.ingest.running || pulse?.ingest.compiling,
  );
  const current = NAV.find((n) => (n.href === "/" ? path === "/" : path.startsWith(n.href)));

  return (
    <div className="h-screen bg-void text-frost flex flex-col overflow-hidden">
      <div className="h-9 shrink-0 bg-volcanic text-void flex items-center justify-between px-4 md:px-6 text-[11px] uppercase tracking-[0.06em]">
        <span>Cinder</span>
        <span className="hidden sm:block">
          {me ? `${me.organizationName} · ${me.role}` : "signing in"}
        </span>
      </div>
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <aside className="hidden md:flex w-[220px] shrink-0 flex-col border-r border-line min-h-0">
          <Link href="/" className="px-6 py-5 flex items-center gap-3 shrink-0">
            <span className="grid grid-cols-2 gap-[3px]">
              <span className="h-1.5 w-1.5 bg-volcanic" />
              <span className="h-1.5 w-1.5 bg-frost" />
              <span className="h-1.5 w-1.5 bg-frost/40" />
              <span className="h-1.5 w-1.5 bg-volcanic" />
            </span>
            <span className="text-[16px] lowercase">cinder</span>
          </Link>
          <nav className="px-3 flex-1 min-h-0 overflow-y-auto overscroll-contain">
            {NAV.map((item) => {
              const on = item.href === "/" ? path === "/" : path.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`block px-3 py-2.5 border-t border-line ${on ? "text-frost" : "text-smoke hover:text-frost"}`}
                >
                  <div className="text-[13px]">{item.label}</div>
                  <div className="text-[11px] text-slate mt-0.5">{item.hint}</div>
                </Link>
              );
            })}
          </nav>
          <div className="shrink-0 border-t border-line px-3 py-3 flex flex-col gap-2">
            <a
              href="/guide"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 text-[12px] text-smoke hover:text-frost"
            >
              Guide ↗
            </a>
            <a
              href="/lab"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 text-[12px] text-smoke hover:text-frost"
            >
              Lab ↗
            </a>
            <a
              href="/portal"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 text-[12px] text-smoke hover:text-frost"
            >
              Portal ↗
            </a>
          </div>
        </aside>
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          <header className="h-14 shrink-0 border-b border-line flex items-center justify-between px-4 md:px-6 gap-4">
            <div>
              <div className="text-[13px]">{current?.label ?? "Cinder"}</div>
              <div className="text-[11px] text-smoke">{current?.hint}</div>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOrgOpen((v) => !v)}
                  className="h-8 px-3 border border-line text-[11px] uppercase tracking-[0.06em] text-smoke"
                >
                  Org
                </button>
                {orgOpen ? (
                  <div className="absolute right-0 top-9 z-20 w-40 border border-line bg-void">
                    {ORG.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOrgOpen(false)}
                        className="block px-3 py-2 text-[12px] text-smoke hover:text-frost"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
              <StatusPill tone={scanning ? "scanning" : "active"} label={scanning ? "refreshing" : "live"} />
              <button
                type="button"
                disabled={busy || scanning}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await postIngest(true);
                    setPulse(await getPulse());
                  } finally {
                    setBusy(false);
                  }
                }}
                className="h-8 px-3 border border-frost text-[11px] uppercase tracking-[0.06em] disabled:opacity-40"
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/v1/auth/logout", { method: "POST" });
                  router.replace("/login");
                }}
                className="h-8 px-3 border border-line text-[11px] uppercase tracking-[0.06em] text-smoke"
              >
                Sign out
              </button>
              <div className="font-mono text-[12px] tabular-nums hidden lg:block">{now}</div>
            </div>
          </header>
          <nav className="md:hidden shrink-0 flex overflow-x-auto border-b border-line">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-3 text-[11px] uppercase tracking-[0.06em] whitespace-nowrap ${
                  (item.href === "/" ? path === "/" : path.startsWith(item.href))
                    ? "text-frost"
                    : "text-smoke"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <a
              href="/guide"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-3 text-[11px] uppercase tracking-[0.06em] text-smoke whitespace-nowrap"
            >
              Guide
            </a>
            <a
              href="/lab"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-3 text-[11px] uppercase tracking-[0.06em] text-smoke whitespace-nowrap"
            >
              Lab
            </a>
            <a
              href="/portal"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-3 text-[11px] uppercase tracking-[0.06em] text-smoke whitespace-nowrap"
            >
              Portal
            </a>
          </nav>
          <main className="flex-1 min-h-0 overflow-y-auto">{children}</main>
        </div>
      </div>
    </div>
  );
}
