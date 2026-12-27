import type { GlyphIcon } from "@/components/icons";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/ui/cn";
import { TopNav } from "./top-nav";

type PageShellProps = {
  children: ReactNode;
  title?: string;
  icon?: GlyphIcon;
  description?: string;
  className?: string;
};

export function PageShell({ children, title, description, icon, className }: PageShellProps) {
  return (
    <>
      <TopNav />
      <main className={cn("soj-container flex min-w-0 flex-1 flex-col py-8", className)} id="main-content" tabIndex={-1}>
        {title ? <PageHeader title={title} icon={icon} description={description} className="mb-5 sm:mb-7" /> : null}
        {children}
      </main>
    </>
  );
}
