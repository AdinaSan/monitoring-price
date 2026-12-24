import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { adminApi, type DashboardLayout, type LayoutWidget } from "@/shared/api";
import { widgetKeys } from "./use-widgets";

/** Своя раскладка дашборда (`GET /admin/dashboard/layout`); не сохраняли — раскладка роли. */
export function useDashboardLayout() {
  return useQuery({
    queryKey: widgetKeys.layout,
    queryFn: () => adminApi.getDashboardLayout(),
  });
}

interface SaveContext {
  previous: DashboardLayout | undefined;
  seq: number;
}

const LAYOUT_SAVE_SCOPE = "dashboard-layout";

/**
 * Сохранить раскладку целиком (`PUT`) с оптимистичным обновлением: экран меняется сразу,
 * ошибка откатывает к прежней раскладке. Ответ кладём в кеш только от последнего сохранения —
 * быстрые клики не перетирают друг друга.
 */
export function useSaveDashboardLayout() {
  const client = useQueryClient();
  const latest = useRef(0);
  return useMutation<DashboardLayout, Error, LayoutWidget[], SaveContext>({
    // Запросы идут по одному: «Шире» дважды подряд не сохранит на сервере промежуточный размер.
    scope: { id: LAYOUT_SAVE_SCOPE },
    mutationFn: (widgets) => adminApi.saveDashboardLayout({ widgets }),
    onMutate: async (widgets) => {
      await client.cancelQueries({ queryKey: widgetKeys.layout });
      const previous = client.getQueryData<DashboardLayout>(widgetKeys.layout);
      client.setQueryData<DashboardLayout>(widgetKeys.layout, {
        widgets,
        is_default: false,
        updated_at: previous?.updated_at ?? null,
      });
      latest.current += 1;
      return { previous, seq: latest.current };
    },
    onError: (_error, _widgets, context) => {
      if (context?.seq !== latest.current) return;
      client.setQueryData(widgetKeys.layout, context.previous);
      void client.invalidateQueries({ queryKey: widgetKeys.layout });
    },
    onSuccess: (layout, _widgets, context) => {
      if (context.seq === latest.current) client.setQueryData(widgetKeys.layout, layout);
    },
  });
}

/** «Сбросить дашборд» (`DELETE`): ответ — раскладка роли по умолчанию. */
export function useResetDashboardLayout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => adminApi.resetDashboardLayout(),
    onSuccess: (layout) => client.setQueryData(widgetKeys.layout, layout),
  });
}
