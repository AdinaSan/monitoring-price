import type { TFunction } from "i18next";
import type { ParameterValue, SystemParameter } from "@/shared/api";

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;
const INTEGER = /^-?\d+$/;
const DECIMAL = /^-?\d+([.,]\d+)?$/;

export type ParsedInput = { ok: true; value: ParameterValue } | { ok: false; error: string };

/** Значение поля ввода как строка для параметра. */
export function toInputText(value: ParameterValue): string {
  return String(value);
}

/**
 * Разбор введённой строки по типу параметра с проверкой границ до отправки (те же правила, что на сервере);
 * ограничение «напоминание < таймаута» и формат почты/телефона проверяет только сервер.
 */
export function parseParameterInput(
  parameter: SystemParameter,
  text: string,
  t: TFunction,
): ParsedInput {
  const trimmed = text.trim();
  switch (parameter.value_type) {
    case "boolean":
      return { ok: true, value: trimmed === "true" };
    case "string":
      return { ok: true, value: trimmed };
    case "time_of_day":
      return TIME_OF_DAY.test(trimmed)
        ? { ok: true, value: trimmed }
        : { ok: false, error: t("params.err_type_mismatch") };
    case "integer":
    case "decimal": {
      const pattern = parameter.value_type === "integer" ? INTEGER : DECIMAL;
      if (!pattern.test(trimmed)) return { ok: false, error: t("params.err_type_mismatch") };
      const value = Number(trimmed.replace(",", "."));
      const { min, max } = parameter;
      if (min !== null && value < min) {
        return { ok: false, error: t("params.err_below_min", { min, max: max ?? "" }) };
      }
      if (max !== null && value > max) {
        return { ok: false, error: t("params.err_above_max", { min: min ?? "", max }) };
      }
      return { ok: true, value };
    }
  }
}
