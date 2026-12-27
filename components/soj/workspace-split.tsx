"use client";

import { GripVertical } from "@/components/icons";
import type { ReactNode } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { useI18n } from "@/components/providers/i18n-provider";

type WorkspaceSplitProps = {
  left: ReactNode;
  right: ReactNode;
  leftSize?: string;
};

export function WorkspaceSplit({ left, right, leftSize = "49%" }: WorkspaceSplitProps) {
  const { t } = useI18n();
  return (
    <div className="min-h-[505px] flex-1">
      <Group orientation="horizontal">
        <Panel defaultSize={leftSize} minSize="360px" className="rounded-soj-lg">{left}</Panel>
        <Separator
          aria-label={t("problems.resize")}
          title={t("problems.resizeHint")}
          className="group flex w-5 items-center justify-center rounded-soj-sm text-soj-faint hover:text-soj-accent focus-visible:outline-offset-0 data-[separator=active]:text-soj-accent"
        >
          <span className="flex h-16 items-center rounded-soj-sm group-hover:bg-soj-accent/10 group-data-[separator=active]:bg-soj-accent/10">
            <GripVertical aria-hidden size={16} />
          </span>
        </Separator>
        <Panel minSize="360px" className="rounded-soj-lg">{right}</Panel>
      </Group>
    </div>
  );
}
