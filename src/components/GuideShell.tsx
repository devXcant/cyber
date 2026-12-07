"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/guide", label: "Overview" },
  { href: "/guide/playbooks", label: "Playbooks" },
];

export function GuideShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="min-h-screen bg-[#f4f1ea] text-[#161616]">
      <header className="border-b border-[#d6d0c4] px-6 py-4 flex items-center justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-[0.14em] text-[#7a7468]">Cinder Guide</div>
          <div className="text-[20px] font-light tracking-[-0.03em]">How we work</div>
        </div>
        <a
          href="/"
          className="h-9 px-3 border border-[#161616] text-[11px] uppercase tracking-[0.08em]"
        >
          Back to desk
        </a>
      </header>
      <div className="max-w-[920px] mx-auto px-6 py-10 flex flex-col md:flex-row gap-10">
        <aside className="md:w-44 shrink-0">
          <nav className="flex md:flex-col gap-2">
            {LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`text-[14px] ${path === item.href ? "text-[#e2301c]" : "text-[#5c574e]"}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}
