import type { ReactNode } from "react";
import { Table } from "@/components/ui/table";
import { cn } from "@/lib/ui/cn";

export function AdminTable({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("soj-table-scroll [--scroll-inset:282px]", className)}>
      <Table>{children}</Table>
    </div>
  );
}
