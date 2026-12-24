import { useState } from "react";
import { isOpenRemark } from "@/entities/review";
import type { ReviewRow } from "@/shared/api";
import { DecidedRow } from "./DecidedRow";
import { RemarkCard, type RemarkCardProps } from "./RemarkCard";

interface RemarkItemProps extends Omit<RemarkCardProps, "onCancel"> {
  corrected: boolean;
}

/** Замечание: пока не решено — карточка с действиями, после решения — одна строка. */
export function RemarkItem({ corrected, ...card }: RemarkItemProps) {
  const { row, editable, onOpen } = card;
  // Карточку решённой строки открывают для версии: новое решение даёт новую версию и закрывает её.
  const [changing, setChanging] = useState<number | null>(null);
  const [shownVersion] = useState<ReviewRow["version"]>(row.version);
  if (isOpenRemark(row)) return <RemarkCard {...card} />;
  if (editable && changing === row.version) {
    return <RemarkCard {...card} onCancel={() => setChanging(null)} />;
  }
  return (
    <DecidedRow
      row={row}
      corrected={corrected}
      takeFocus={row.version !== shownVersion}
      onChange={editable ? () => setChanging(row.version) : null}
      onOpen={() => onOpen(row.id)}
    />
  );
}
