import { createContext, use } from "react";
import type { Region } from "@/shared/api";
import type { RegionOption } from "./region-selection";

export interface RegionContextValue {
  /** `all` или id региона. */
  selected: string;
  /** Выбранный регион; `null` — «Все регионы». */
  region: Region | null;
  /** Параметр `region_id` для запросов данных: `undefined` — без фильтра по региону. */
  regionId: string | undefined;
  options: RegionOption[];
  /** Один вариант выбора — переключатель не нужен, показываем статичную подпись. */
  isSingle: boolean;
  setRegion: (value: string) => void;
}

export const RegionContext = createContext<RegionContextValue | null>(null);

/** Выбранный регион и его смена; доступен внутри `RegionProvider` (закрытая зона админки). */
export function useRegion(): RegionContextValue {
  const value = use(RegionContext);
  if (!value) throw new Error("useRegion вызван вне RegionProvider");
  return value;
}
