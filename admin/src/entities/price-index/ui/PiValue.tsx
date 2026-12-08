import { cn } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import { formatPi, formatShare, piMeaning, PI_TONE_CLASS } from "../model/pi-format";

interface PiValueProps {
  pi: number | null;
  found: number;
  total: number;
  /** Доля аналогов среди найденных (0–1); не передана — не показывается. */
  analogShare?: number | null;
  align?: "start" | "end";
  className?: string;
}

/** PI с двумя знаками, смысл словами («дешевле на 9%») и покрытие «найдено N из M» — без порога. */
export function PiValue({ pi, found, total, analogShare, align = "end", className }: PiValueProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const meaning = pi === null ? null : piMeaning(pi);
  return (
    <span
      className={cn(
        "flex flex-col gap-0.5",
        align === "end" ? "items-end text-right" : "items-start",
        className,
      )}
    >
      <span
        className={cn(
          "text-body-strong tnum",
          meaning ? PI_TONE_CLASS[meaning.tone] : "text-text-secondary",
        )}
      >
        {formatPi(pi, locale)}
      </span>
      {meaning ? (
        <span className="text-caption whitespace-nowrap text-text-secondary">
          {t(`indexes.meaning_${meaning.tone}`, { percent: meaning.percent })}
        </span>
      ) : (
        <span className="text-caption whitespace-nowrap text-text-secondary">
          {t("indexes.no_found")}
        </span>
      )}
      <span className="text-caption whitespace-nowrap text-text-secondary tnum">
        {t("indexes.coverage", { found, total })}
      </span>
      {analogShare !== undefined && analogShare !== null && analogShare > 0 ? (
        <span className="text-caption whitespace-nowrap text-text-secondary tnum">
          {t("indexes.analog_share", { share: formatShare(analogShare, locale) })}
        </span>
      ) : null}
    </span>
  );
}
