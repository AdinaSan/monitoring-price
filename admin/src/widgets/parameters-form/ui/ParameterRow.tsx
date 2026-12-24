import { Button, toast } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  mapParameterError,
  parameterHint,
  parameterLabel,
  parseParameterInput,
  toInputText,
  useUpdateParameter,
} from "@/entities/system-setting";
import type { SystemParameter } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { HeadingHint } from "@/shared/ui";
import { ParameterControl } from "./ParameterControl";

interface ParameterRowProps {
  parameter: SystemParameter;
  canManage: boolean;
}

/**
 * Один параметр: название простыми словами и значение с единицей; зачем он и какие границы — в окошке у
 * названия. «Сохранить» появляется, когда значение изменили; переключатель сохраняется сразу.
 * Ошибка сервера `PARAMETER_VALUE_INVALID` раскладывается по `details.reason`.
 */
export function ParameterRow({ parameter, canManage }: ParameterRowProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const update = useUpdateParameter();
  const original = toInputText(parameter.value);
  const [text, setText] = useState(original);
  const [error, setError] = useState<string | null>(null);
  const label = parameterLabel(parameter, t);
  const dirty = text !== original;
  const isSwitch = parameter.value_type === "boolean";
  // «шт.» ничего не добавляет: что считаем, сказано в названии.
  const unit =
    parameter.unit && parameter.unit !== "count" ? t(`params.unit_${parameter.unit}`) : null;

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
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (dirty) void save(text);
      }}
      className="flex flex-col gap-2 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <HeadingHint title={label} heading={<p className="text-body break-words">{label}</p>}>
            <p>{parameterHint(parameter, t)}</p>
            {parameter.min !== null && parameter.max !== null ? (
              <p>{t("params.range", { min: parameter.min, max: parameter.max })}</p>
            ) : null}
          </HeadingHint>
        </div>
        <div className="flex items-center gap-2">
          <div className={isSwitch ? "" : parameter.value_type === "string" ? "w-56" : "w-32"}>
            <ParameterControl
              parameter={parameter}
              text={text}
              label={label}
              invalid={error !== null}
              disabled={!canManage || update.isPending}
              onChange={change}
            />
          </div>
          {/* Слот единицы одной ширины: поля стоят ровной колонкой. */}
          {isSwitch ? null : <span className="w-10 text-body text-text-secondary">{unit}</span>}
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-label text-brand-red">
          {error}
        </p>
      ) : null}
      {canManage && !isSwitch && dirty ? (
        <Button type="submit" className="self-end max-sm:w-full" loading={update.isPending}>
          {t("settings_common.save")}
          <span className="sr-only"> {label}</span>
        </Button>
      ) : null}
      {canManage && !isSwitch && !dirty && !parameter.is_default ? (
        <Button variant="link" className="self-end" onClick={reset}>
          {t("params.reset_default", { value: toInputText(parameter.default_value) })}
        </Button>
      ) : null}
    </form>
  );
}
