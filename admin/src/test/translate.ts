import type { ParseKeys } from "i18next";
import { i18n } from "@/shared/i18n";

/** Строка словаря в текущем языке тестов (русский): ключи типизированы, результат — `string`. */
export function tr(key: ParseKeys, options?: Record<string, string | number>): string {
  return options ? i18n.t(key, options) : i18n.t(key);
}
