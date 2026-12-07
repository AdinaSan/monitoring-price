import { cn } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { placeholderOf } from "../model/insert-at-cursor";

interface VariableChipsProps {
  variables: readonly string[];
  onInsert: (variable: string) => void;
}

/** Переменные события: нажатие вставляет `{{name}}` на место курсора в последнем выбранном поле. */
export function VariableChips({ variables, onInsert }: VariableChipsProps) {
  const { t } = useTranslation();
  if (variables.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-label text-text-secondary">{t("notif_templates.variables_hint")}</p>
      <ul className="flex flex-wrap gap-2" aria-label={t("notif_templates.variables")}>
        {variables.map((variable) => (
          <li key={variable}>
            <button
              type="button"
              // Не отбираем фокус у поля, иначе положение курсора потеряется.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onInsert(variable)}
              className={cn(
                "inline-flex min-h-tap cursor-pointer items-center rounded-full bg-surface-2 px-3 text-label",
                "hover:bg-surface-3 focus-visible:focus-ring",
              )}
            >
              {placeholderOf(variable)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
