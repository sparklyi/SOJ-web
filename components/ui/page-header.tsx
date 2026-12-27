import type { GlyphIcon } from "@/components/icons";
import type { ReactNode } from "react";

type PageHeaderProps = {
  icon?: GlyphIcon;
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({ icon: Icon, eyebrow, title, description, actions, className }: PageHeaderProps) {
  return (
    <header className={className}>
      <div className="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 items-center gap-4">
          {Icon && <Icon className="mx-1 text-soj-accent" size={26} />}
          <div className="grid min-w-0 gap-1.5">
            {eyebrow ? <p className="text-[13px] font-medium text-soj-accent">{eyebrow}</p> : null}
            <h1 className="text-[32px] font-semibold leading-tight tracking-tight wrap-anywhere">{title}</h1>
            {description ? <p className="max-w-2xl text-sm leading-6 text-soj-muted">{description}</p> : null}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
