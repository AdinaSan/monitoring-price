import { cn } from "@pm/ui";
import { useTranslation } from "react-i18next";

export type ImportStep = "file" | "check" | "preview";
const ORDER: readonly ImportStep[] = ["file", "check", "preview"];

/** Шаги «Файл → Проверка → Предпросмотр» (SettingsUpload); текущий выделен, пройденные — тёмные. */
export function ImportSteps({ current }: { current: ImportStep }) {
  const { t } = useTranslation();
  const at = ORDER.indexOf(current);
  return (
    <ol
      aria-label={t("xlsx_import.steps")}
      className="flex flex-wrap items-center gap-x-2 gap-y-1 md:gap-3"
    >
      {ORDER.map((step, index) => (
        <li
          key={step}
          aria-current={step === current ? "step" : undefined}
          className={cn(
            "flex items-center gap-1.5 text-body-strong md:gap-2",
            index > at && "text-text-secondary",
          )}
        >
          <span
            className={cn(
              "flex size-5 items-center justify-center rounded-pill text-label tnum md:size-6",
              index <= at ? "bg-ink text-on-ink" : "bg-surface-2",
            )}
          >
            {index + 1}
          </span>
          {t(`xlsx_import.step_${step}`)}
        </li>
      ))}
    </ol>
  );
}
