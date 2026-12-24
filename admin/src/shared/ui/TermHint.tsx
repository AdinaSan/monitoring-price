import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { InfoHint } from "./InfoHint";

/** Слова, которые объясняем на месте; тексты — `hints.<слово>_title` и `hints.<слово>_text`. */
export type HintTerm = "pi" | "draft" | "exact" | "median";

/** Подсказка к термину: одно объяснение на все экраны; `heading` — заголовок, наведение на который её открывает. */
export function TermHint({ term, heading }: { term: HintTerm; heading?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <InfoHint title={t(`hints.${term}_title`)} heading={heading}>
      <p>{t(`hints.${term}_text`)}</p>
    </InfoHint>
  );
}
