import { useCallback, useEffect, useMemo, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { useSession } from "@/entities/session";
import { ALL_REGIONS, REGION_PARAM } from "@/shared/config/region";
import { RegionContext, type RegionContextValue } from "../model/region-context";
import { readStoredRegion, writeStoredRegion } from "../model/region-storage";
import { regionOptions, resolveRegion } from "../model/region-selection";

/**
 * Глобальный выбранный регион. Источники по приоритету: `?region=` в адресе → localStorage → значение по умолчанию.
 * Выбор зеркалится в адрес (replace, без записи в историю) и в localStorage, поэтому переходы по разделам
 * и перезагрузка сохраняют регион, а ссылку с `?region=` можно отправить коллеге.
 */
export function RegionProvider({ children }: { children: ReactNode }) {
  const me = useSession();
  const [params, setParams] = useSearchParams();
  const urlValue = params.get(REGION_PARAM);
  const selected = resolveRegion(me, urlValue, readStoredRegion());

  const writeToUrl = useCallback(
    (value: string) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set(REGION_PARAM, value);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  useEffect(() => {
    writeStoredRegion(selected);
    if (urlValue !== selected) writeToUrl(selected);
  }, [selected, urlValue, writeToUrl]);

  const setRegion = useCallback(
    (value: string) => {
      const next = resolveRegion(me, value);
      writeStoredRegion(next);
      writeToUrl(next);
    },
    [me, writeToUrl],
  );

  const value = useMemo<RegionContextValue>(() => {
    const options = regionOptions(me);
    return {
      selected,
      region: options.find((option) => option.value === selected)?.region ?? null,
      regionId: selected === ALL_REGIONS ? undefined : selected,
      options,
      isSingle: options.length <= 1,
      setRegion,
    };
  }, [me, selected, setRegion]);

  return <RegionContext value={value}>{children}</RegionContext>;
}
