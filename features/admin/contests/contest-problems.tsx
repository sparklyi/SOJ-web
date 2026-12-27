"use client";

import { FloatingPortal } from "@floating-ui/react";
import { DragDropProvider, DragOverlay } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { useRef } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { parsePositiveId } from "@/lib/domain/id";
import { Input } from "@/components/ui/input";

export type ProblemRow = { id: number; problemId: string; label: string };

type ContestProblemsProps = {
  rows: ProblemRow[];
  disabled: boolean;
  onChange: (next: ProblemRow[]) => void;
};

export function ContestProblems({ rows, onChange, disabled }: ContestProblemsProps) {
  const { t } = useI18n();
  const sequence = useRef(rows.length);

  function move(from: number, to: number) {
    if (disabled || to === from || to < 0 || to >= rows.length) return;
    const next = [...rows];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  return (
    <fieldset disabled={disabled} className="grid min-w-0 gap-3 border-t border-soj-line pt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">
          {t("admin.contests.problems")} <span className="ml-1 font-mono text-sm text-soj-muted">{rows.length}</span>
        </h3>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...rows, { id: sequence.current++, problemId: "", label: "" }])}
        >
          <Plus size={14} />
          {t("admin.contests.addProblem")}
        </Button>
      </div>
      {rows.length > 0 && (
        <DragDropProvider
          onDragEnd={({ canceled, operation, nativeEvent }) => {
            const { source } = operation;
            if (canceled || !isSortable(source)) return;
            let destination = source.index;
            // PointerSensor batches moves by animation frame. A fast release can
            // arrive before the final move, while the pointer is already over another row.
            if (nativeEvent instanceof PointerEvent && nativeEvent.clientY !== operation.position.current.y) {
              const list = source.element?.parentElement;
              const row = document.elementFromPoint(nativeEvent.clientX, nativeEvent.clientY)?.closest("[data-problem-row]");
              if (list && row?.parentElement === list) destination = Array.from(list.children).indexOf(row);
            }
            move(source.initialIndex, destination);
          }}
        >
          <div className="grid gap-2">
            {rows.map((row, index) => (
              <ProblemEntry
                key={row.id}
                row={row}
                disabled={disabled}
                index={index}
                length={rows.length}
                move={move}
                edit={(patch) => onChange(rows.map((item) => (item.id === row.id ? { ...item, ...patch } : item)))}
                remove={() => onChange(rows.filter((item) => item.id !== row.id))}
              />
            ))}
          </div>
          <FloatingPortal>
            <DragOverlay className="pointer-events-none" dropAnimation={{ duration: 140, easing: "ease-out" }}>
              {(source) => {
                const row = rows.find((item) => item.id === source.id);
                if (!row) return null;
                return (
                  <div aria-hidden className="soj-floating flex h-full items-center gap-4 rounded-soj-md border border-soj-accent px-6 text-sm font-medium text-soj-text">
                    <GripVertical size={18} className="text-soj-accent" />
                    {t("admin.contests.problemId")}
                    <strong className="max-w-[35%] truncate font-mono">{row.problemId || "—"}</strong>
                    <span className="h-5 w-px bg-soj-line" />
                    {t("admin.contests.label")}
                    <strong className="truncate font-mono">{row.label || "—"}</strong>
                  </div>
                );
              }}
            </DragOverlay>
          </FloatingPortal>
        </DragDropProvider>
      )}
    </fieldset>
  );
}

type EntryProps = {
  row: ProblemRow;
  disabled: boolean;
  index: number;
  length: number;
  move: (from: number, to: number) => void;
  edit: (patch: Partial<Pick<ProblemRow, "problemId" | "label">>) => void;
  remove: () => void;
};

function ProblemEntry({ disabled, row, index, length, edit, remove, move }: EntryProps) {
  const { t } = useI18n();
  const { ref, handleRef, isDragging } = useSortable({ id: row.id, index, disabled: disabled || length < 2 });
  return (
    <div
      ref={ref}
      data-problem-row=""
      data-dragging={isDragging}
      className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-end gap-2 sm:grid-cols-[auto_1fr_1fr_auto] sm:gap-3 rounded-soj-md border border-soj-line bg-soj-bg-raised p-3 data-[dragging=true]:border-soj-accent data-[dragging=true]:opacity-35"
    >
      <Button
        type="button"
        variant="ghost"
        iconOnly
        ref={handleRef}
        className="h-11 touch-none cursor-grab!"
        aria-label={t("admin.contests.reorder", { number: index + 1 })}
        disabled={length === 1}
      >
        <GripVertical size={18} />
      </Button>
      <Input
        name={`admin-contest-problem-${row.id}`}
        inputMode="numeric"
        error={row.problemId && parsePositiveId(row.problemId) === null ? t("manage.contests.invalidProblemId") : undefined}
        label={t("admin.contests.problemId")}
        value={row.problemId}
        onChange={(event) => edit({ problemId: event.target.value })}
        required
      />
      <Input
        name={`admin-contest-label-${row.id}`}
        label={t("admin.contests.label")}
        maxLength={16}
        value={row.label}
        pattern=".*\S.*"
        onChange={(event) => edit({ label: event.target.value })}
        required
      />
      <div className="flex h-11 items-center gap-1 max-sm:col-span-full max-sm:justify-end">
        <Button
          type="button"
          variant="ghost"
          iconOnly
          size="sm"
          disabled={index === 0}
          aria-label={t("admin.contests.moveUp")}
          onClick={() => move(index, index - 1)}
        >
          <ArrowUp size={15} />
        </Button>
        <Button
          type="button"
          variant="ghost"
          iconOnly
          size="sm"
          disabled={index === length - 1}
          aria-label={t("admin.contests.moveDown")}
          onClick={() => move(index, index + 1)}
        >
          <ArrowDown size={15} />
        </Button>
        <Button type="button" variant="ghost" size="sm" className="text-soj-danger" onClick={remove}>
          <Trash2 size={14} />
          {t("admin.contests.removeProblem")}
        </Button>
      </div>
    </div>
  );
}
