"use client";

import { usePathname } from "next/navigation";
import { AppShell } from "./AppShell";
import { GuideShell } from "./GuideShell";
import { LabShell } from "./LabShell";
import { PortalShell } from "./PortalShell";

export function Chrome({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path === "/login") return <>{children}</>;
  if (path === "/portal" || path.startsWith("/portal/")) {
    return <PortalShell>{children}</PortalShell>;
  }
  if (path === "/guide" || path.startsWith("/guide/")) {
    return <GuideShell>{children}</GuideShell>;
  }
  if (path === "/lab" || path.startsWith("/lab/")) {
    return <LabShell>{children}</LabShell>;
  }
  return <AppShell>{children}</AppShell>;
}
