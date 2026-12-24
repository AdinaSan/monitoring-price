import { appIcons, Button, Icon } from "@pm/ui";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { ReviewRow } from "@/shared/api";
import { comparablePrice } from "./remark-reasons";
import { useRowFormat } from "./use-row-format";

interface DecidedRowProps {
  row: ReviewRow;
  /** Офис принял строку с другой ценой. */
  corrected: boolean;
  /** Решение только что приняли здесь: карточка исчезла, фокус переходит на эту строку. */
  takeFocus: boolean;
  /** Нет — менять нельзя (только просмотр). */
  onChange: (() => void) | null;
  onOpen: () => void;
}

/** Решённое замечание одной строкой: товар, что решили и «Изменить решение». */
export function DecidedRow({ row, corrected, takeFocus, onChange, onOpen }: DecidedRowProps) {
  const { t } = useTranslation();
  const format = useRowFormat();
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (takeFocus && document.activeElement === document.body) {
      root.current?.focus({ preventScroll: true });
    }
  }, [takeFocus]);
  const waiting = row.status === "rework";
  const price = row.availability === "oos" ? null : comparablePrice(row);
  const decision = (): string => {
    if (waiting) return t("review_steps.decided_waiting");
    if (price === null) return t("review_steps.decided_accepted_plain");
    const key = corrected ? "review_steps.decided_fixed" : "review_steps.decided_accepted";
    return t(key, { price: format.money(price) });
  };
  return (
    <article
      ref={root}
      tabIndex={-1}
      aria-label={row.sku.name}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-border bg-surface-1 px-4 py-2 outline-none"
    >
      <Icon
        icon={waiting ? appIcons.time : appIcons.success}
        className={waiting ? "text-text-secondary" : "text-status-approved-fg"}
      />
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-tap min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-tag text-left hover:underline focus-visible:focus-ring"
      >
        <span className="text-body-strong break-words">{row.sku.name}</span>
        <span className="text-label text-text-secondary tnum">{decision()}</span>
      </button>
      {onChange ? (
        <Button
          variant="link"
          aria-label={t("review_steps.change_of", { name: row.sku.name })}
          onClick={onChange}
        >
          {t("review_steps.change")}
        </Button>
      ) : null}
    </article>
  );
}
