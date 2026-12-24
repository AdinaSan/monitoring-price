import { useCallback } from "react";
import { useSearchParams } from "react-router";
import { REVIEW_PARAM } from "@/shared/config/routes";

export interface ReviewLocation {
  /** Сбор из адреса; null — берётся самый свежий. */
  waveId: string | null;
  /** Маркет (задание) из адреса; null — не выбран. */
  taskId: string | null;
  openWave: (waveId: string) => void;
  openMarket: (taskId: string | null) => void;
}

/**
 * Сбор и маркет «Проверки» живут в адресе (`?wave=…&market=…`): ссылки с дашборда открывают
 * нужный маркет, а обновление страницы не сбрасывает место работы. Остальные параметры
 * (регион шапки) сохраняются.
 */
export function useReviewLocation(): ReviewLocation {
  const [params, setParams] = useSearchParams();
  const update = useCallback(
    (change: (next: URLSearchParams) => void) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          change(next);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  const openWave = useCallback(
    (waveId: string) =>
      update((next) => {
        next.set(REVIEW_PARAM.wave, waveId);
        next.delete(REVIEW_PARAM.market);
      }),
    [update],
  );
  const openMarket = useCallback(
    (taskId: string | null) =>
      update((next) => {
        if (taskId === null) next.delete(REVIEW_PARAM.market);
        else next.set(REVIEW_PARAM.market, taskId);
      }),
    [update],
  );
  return {
    waveId: params.get(REVIEW_PARAM.wave),
    taskId: params.get(REVIEW_PARAM.market),
    openWave,
    openMarket,
  };
}
