import type { ReactNode } from "react";
import { Table } from "@/components/ui/table";
import { cn } from "@/lib/ui/cn";

export function AdminTable({ children, className, layout = "records" }: {
  children: ReactNode;
  className?: string;
  layout?: "records" | "audit" | "matrix";
}) {
  return (
    <div data-layout={layout} className={cn("soj-table-scroll [--scroll-inset:282px]", className)}>
      <Table>{children}</Table>
    </div>
  );
}
