import { Button, toast } from "@pm/ui";
import type { TFunction } from "i18next";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  mapParameterError,
  parameterDescription,
  parameterLabel,
  parseParameterInput,
  toInputText,
  useUpdateParameter,
} from "@/entities/system-setting";
import type { SystemParameter } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ParameterControl } from "./ParameterControl";

interface ParameterRowProps {
  parameter: SystemParameter;
  canManage: boolean;
}

function rangeHint(parameter: SystemParameter, t: TFunction): string | null {
  if (parameter.min === null || parameter.max === null) return null;
  return t("params.range", { min: parameter.min, max: parameter.max });
}

/**
 * Один параметр: название на языке интерфейса, описание, значение с единицей и границами.
 * Сохраняется отдельно от остальных; ошибка сервера `PARAMETER_VALUE_INVALID` раскладывается по `details.reason`.
 * Переключатель сохраняется сразу.
 */
export function ParameterRow({ parameter, canManage }: ParameterRowProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const update = useUpdateParameter();
  const hintId = useId();
  const original = toInputText(parameter.value);
  const [text, setText] = useState(original);
  const [error, setError] = useState<string | null>(null);
  const label = parameterLabel(parameter, locale);
  const dirty = text !== original;
  const isSwitch = parameter.value_type === "boolean";
  const unit = parameter.unit ? t(`params.unit_${parameter.unit}`) : null;

  const save = async (nextText: string) => {
    const parsed = parseParameterInput(parameter, nextText, t);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    try {
      await update.mutateAsync({ key: parameter.key, value: parsed.value });
      toast.success(t("params.saved", { name: label }));
    } catch (failure) {
      setError(mapParameterError(failure, parameter, t, locale));
      if (isSwitch) setText(original);
    }
  };

  const change = (next: string) => {
    setText(next);
    setError(null);
    if (isSwitch) void save(next);
  };
  const reset = () => {
    const defaultText = toInputText(parameter.default_value);
    setText(defaultText);
    void save(defaultText);
  };

  return (
    <div className="flex flex-col gap-2 border-b border-border py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-body-strong break-words">{label}</p>
          <p id={hintId} className="text-label text-text-secondary">
            {parameterDescription(parameter, locale)}
            {rangeHint(parameter, t) ? ` · ${rangeHint(parameter, t)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <div className={isSwitch ? "" : "w-40"}>
              <ParameterControl
                parameter={parameter}
                text={text}
                label={label}
                describedBy={hintId}
                invalid={error !== null}
                disabled={!canManage || update.isPending}
                onChange={change}
              />
            </div>
            {/* Слот единицы одной ширины во всех строках: поля и «Сохранить» стоят ровной колонкой. */}
            {isSwitch ? null : <span className="w-12 text-body text-text-secondary">{unit}</span>}
          </div>
          {canManage && !isSwitch ? (
            <Button disabled={!dirty} loading={update.isPending} onClick={() => void save(text)}>
              {t("settings_common.save")}
              <span className="sr-only"> {label}</span>
            </Button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-label text-brand-red">
          {error}
        </p>
      ) : null}
      {canManage && !parameter.is_default ? (
        <Button variant="link" className="self-start" onClick={reset}>
          {t("params.reset_default", { value: toInputText(parameter.default_value) })}
        </Button>
      ) : null}
    </div>
  );
}
