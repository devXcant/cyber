"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/lab", label: "Lab home" },
  { href: "/lab/host", label: "Host key" },
  { href: "/lab/operator", label: "Operator" },
  { href: "/lab/cases", label: "Imported cases" },
];

export function LabShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="min-h-screen bg-[#0d0c08] text-[#f3ead2]">
      <div className="h-8 bg-[#c9a227] text-black flex items-center justify-between px-4 text-[11px] uppercase tracking-[0.08em]">
        <span>Lab · not production</span>
        <a href="/" className="underline">
          Leave lab
        </a>
      </div>
      <header className="border-b border-[#3a3424] px-4 py-4 flex flex-wrap items-center gap-4">
        <div className="text-[16px]">Cinder lab</div>
        <nav className="flex gap-4 text-[13px]">
          {LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={path === item.href || path.startsWith(`${item.href}/`) ? "text-[#c9a227]" : "text-[#9a9178]"}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main>{children}</main>
    </div>
  );
}
