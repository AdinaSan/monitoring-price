import { appIcons, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { TermHint } from "@/shared/ui";

/** Правила расчёта PI (Q-41) — по порядку карточек. */
const RULES = [
  "weight",
  "our",
  "their",
  "missing",
  "analog",
  "coverage",
  "rows",
  "median",
] as const;

interface IndexMethodCardProps {
  /** Формула метрики `pi` из «Метрик и формул» и её версия — из ответа API. */
  formula: string | null;
  version: number | null;
}

/** «Как считаем прайс-индекс (PI)»: формула, правила и как читать значение; свёрнуто по умолчанию. */
export function IndexMethodCard({ formula, version }: IndexMethodCardProps) {
  const { t } = useTranslation();
  return (
    <details className="group rounded-card border border-border bg-surface-1">
      <summary className="flex min-h-tap cursor-pointer list-none items-center gap-2 p-4 text-body-strong focus-visible:focus-ring md:px-6">
        <Icon icon={appIcons.info} />
        <span className="flex-1">{t("indexes.method_title")}</span>
        <Icon icon={appIcons.chevronDown} className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 px-4 pb-4 md:px-6 md:pb-6">
        <div className="flex flex-wrap items-center gap-4">
          <b className="text-item">{t("indexes.method_lhs")}</b>
          <span className="inline-flex flex-col items-center text-body-strong">
            <span>{t("indexes.method_numerator")}</span>
            <span className="border-t-2 border-ink pt-0.5">{t("indexes.method_denominator")}</span>
          </span>
          <span className="max-w-prose text-label text-text-secondary">
            {t("indexes.method_note")}
          </span>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {RULES.map((rule) => (
            <li key={rule} className="flex flex-col gap-1 rounded-card bg-surface-2 px-3 py-3">
              <div className="flex items-center justify-between gap-1">
                <b className="text-body-strong">{t(`indexes.rule_${rule}`)}</b>
                {rule === "our" ? <TermHint term="anchor" /> : null}
                {rule === "weight" ? <TermHint term="version" /> : null}
              </div>
              <span className="text-label text-text-secondary">
                {t(`indexes.rule_${rule}_text`)}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-label">
          <span>
            <b className="text-delta-down tnum">&lt; 1</b> — {t("indexes.read_lt")}
          </span>
          <span>
            <b className="tnum">= 1</b> — {t("indexes.read_eq")}
          </span>
          <span>
            <b className="text-delta-up tnum">&gt; 1</b> — {t("indexes.read_gt")}
          </span>
        </div>
        {formula ? (
          <p className="text-label break-words text-text-secondary">
            {t("indexes.method_formula", { formula, version: version ?? 1 })}
          </p>
        ) : null}
      </div>
    </details>
  );
}
