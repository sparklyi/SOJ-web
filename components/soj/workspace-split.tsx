"use client";

import { CodeXml, FileText, GripVertical, Terminal } from "@/components/icons";
import type { ReactNode } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { useI18n } from "@/components/providers/i18n-provider";
import { useCompactLayout } from "@/components/layout/use-compact-layout";
import { Button } from "@/components/ui/button";

type WorkspaceSplitProps = {
  left: ReactNode;
  right: ReactNode;
  leftSize?: string;
  playground?: boolean;
  showRight: boolean;
  onSwitch: (right: boolean) => void;
};

export function WorkspaceSplit({ left, right, leftSize = "49%", playground, showRight, onSwitch }: WorkspaceSplitProps) {
  const { t } = useI18n();
  const compact = useCompactLayout();
  const Left = playground ? CodeXml : FileText;
  const Right = playground ? Terminal : CodeXml;
  return (
    <div className="soj-work-split min-h-0 flex-1" data-pane={showRight ? "right" : "left"}>
      <div className="soj-work-switch" role="group" aria-label={t("browse.view")}>
        <Button variant="ghost" type="button" aria-pressed={!showRight} onClick={() => onSwitch(false)}>
          <Left size={16} />{t(playground ? "problems.sourceCode" : "problem.statement")}
        </Button>
        <Button variant="ghost" type="button" aria-pressed={showRight} onClick={() => onSwitch(true)}>
          <Right size={16} />{t(playground ? "playground.io" : "problems.sourceCode")}
        </Button>
      </div>
      <Group orientation="horizontal" disabled={compact}>
        <Panel defaultSize={leftSize} minSize={compact ? 0 : "360px"} className="rounded-soj-lg">{left}</Panel>
        <Separator
          aria-label={t("problems.resize")}
          title={t("problems.resizeHint")}
          className="group flex w-5 items-center justify-center rounded-soj-sm text-soj-faint hover:text-soj-accent focus-visible:outline-offset-0 data-[separator=active]:text-soj-accent"
        >
          <span className="flex h-16 items-center rounded-soj-sm group-hover:bg-soj-accent/10 group-data-[separator=active]:bg-soj-accent/10">
            <GripVertical aria-hidden size={16} />
          </span>
        </Separator>
        <Panel minSize={compact ? 0 : "360px"} className="rounded-soj-lg">{right}</Panel>
      </Group>
    </div>
  );
}
