"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export function PortalShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <div className="min-h-screen bg-[#111] text-frost">
      <header className="h-14 border-b border-line flex items-center justify-between px-6">
        <div>
          <div className="text-[11px] uppercase tracking-[0.1em] text-smoke">Customer portal</div>
          <div className="text-[15px]">Your cases and grants</div>
        </div>
        <div className="flex gap-3">
          <Link href="/" className="h-8 px-3 border border-line text-[11px] uppercase tracking-[0.06em] leading-8">
            Operator desk
          </Link>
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
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
