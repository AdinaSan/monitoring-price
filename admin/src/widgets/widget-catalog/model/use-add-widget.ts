import { toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import {
  addWidget,
  canAddWidget,
  MAX_DASHBOARD_WIDGETS,
  useDashboardLayout,
  useSaveDashboardLayout,
} from "@/entities/widget";
import type { WidgetSettings } from "@/features/configure-widget";
import { describeError, type WidgetType } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";

/**
 * «Добавить на дашборд»: виджет встаёт в конец раскладки (`PUT` всей раскладки), затем — на дашборд.
 * Больше 24 виджетов нельзя: подсказка вместо запроса.
 */
export function useAddWidget() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const layout = useDashboardLayout();
  const save = useSaveDashboardLayout();
  const widgets = layout.data?.widgets ?? [];

  const add = async (type: WidgetType, settings: WidgetSettings) => {
    if (!canAddWidget(widgets)) {
      toast.error(t("widgets.limit_reached", { max: MAX_DASHBOARD_WIDGETS }));
      return;
    }
    try {
      await save.mutateAsync(addWidget(widgets, { type, ...settings }));
      toast.success(t("widgets.added", { title: t(`widgets.${type}.title`) }));
      await navigate(ROUTES.dashboard);
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };

  return { add, pending: save.isPending, layoutReady: layout.isSuccess, widgets };
}
