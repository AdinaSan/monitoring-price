import type { TFunction } from "i18next";
import type { SystemParameter } from "@/shared/api";

/**
 * Название параметра простыми словами — из словаря админки: подписи API написаны для разработчиков
 * (со ссылками на ТЗ). Новый параметр без строки в словаре не пройдёт проверку типов.
 */
export function parameterLabel(parameter: Pick<SystemParameter, "key">, t: TFunction): string {
  return t(`params.name_${parameter.key}`);
}

/** Зачем нужен параметр и на что влияет: окошко у названия. */
export function parameterHint(parameter: Pick<SystemParameter, "key">, t: TFunction): string {
  return t(`params.hint_${parameter.key}`);
}
