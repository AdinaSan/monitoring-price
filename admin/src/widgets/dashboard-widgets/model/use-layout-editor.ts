import { toast } from "@pm/ui";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  moveWidget,
  removeWidget,
  updateWidget,
  useDashboardLayout,
  useResetDashboardLayout,
  useSaveDashboardLayout,
  useWidgetCatalog,
  type MoveDirection,
} from "@/entities/widget";
import {
  describeError,
  type LayoutWidget,
  type WidgetCatalogItem,
  type WidgetType,
} from "@/shared/api";
import { useLocale } from "@/shared/i18n";

/**
 * Раскладка дашборда и её правка: порядок, размер, фильтры, «Убрать» (с «Вернуть»), «Сбросить».
 * Каждое изменение — `PUT` всей раскладки с оптимистичным обновлением; ошибка — тост и откат.
 */
export function useLayoutEditor() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const layout = useDashboardLayout();
  const catalog = useWidgetCatalog();
  const save = useSaveDashboardLayout();
  const reset = useResetDashboardLayout();
  const widgets = useMemo(() => layout.data?.widgets ?? [], [layout.data]);
  const byType = useMemo(
    () =>
      new Map<WidgetType, WidgetCatalogItem>(
        (catalog.data?.items ?? []).map((item) => [item.type, item]),
      ),
    [catalog.data],
  );

  const commit = (next: LayoutWidget[]) =>
    save.mutate(next, { onError: (error) => toast.error(describeError(error, locale)) });

  return {
    widgets,
    byType,
    isDefault: layout.data?.is_default ?? false,
    isPending: layout.isPending || catalog.isPending,
    error: layout.error ?? catalog.error,
    retry: () => {
      void layout.refetch();
      void catalog.refetch();
    },
    move: (id: string, direction: MoveDirection) => commit(moveWidget(widgets, id, direction)),
    update: (id: string, patch: Partial<Pick<LayoutWidget, "size" | "filters">>) =>
      commit(updateWidget(widgets, id, patch)),
    remove: (id: string) => {
      const previous = widgets;
      commit(removeWidget(widgets, id));
      toast(t("widgets.removed"), {
        action: { label: t("widgets.undo"), onClick: () => commit(previous) },
      });
    },
    reset: async () => {
      try {
        await reset.mutateAsync();
        toast.success(t("widgets.reset_done"));
      } catch (error) {
        toast.error(describeError(error, locale));
        throw error;
      }
    },
  };
}

export type LayoutEditor = ReturnType<typeof useLayoutEditor>;
