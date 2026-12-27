"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/features/admin/console/admin-shell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const segment = useSelectedLayoutSegment();
  return <AdminShell active={segment ?? "overview"}>{children}</AdminShell>;
}
