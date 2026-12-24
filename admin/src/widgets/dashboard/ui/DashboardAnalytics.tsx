import { appIcons, Collapsible, CollapsibleContent, CollapsibleTrigger, cn, Icon } from "@pm/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAnalyticsOpen } from "../model/use-analytics-open";
import { AnalyticsCharts } from "./AnalyticsCharts";
import { PeriodBar } from "./PeriodBar";

/**
 * «Графики и виджеты»: вся аналитика дашборда в одной секции, свёрнутой по умолчанию. Свёрнутая ничего
 * не запрашивает. Сверху — период, общий для графиков и виджетов; `children` — виджеты сотрудника.
 */
export function DashboardAnalytics({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { open, setOpen } = useAnalyticsOpen();
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 rounded-card border border-border bg-surface-1 p-4 md:px-6">
        <h2>
          <CollapsibleTrigger className="flex min-h-tap w-full cursor-pointer items-center gap-2 text-left text-section-title focus-visible:focus-ring">
            <Icon
              icon={appIcons.chevronDown}
              className={cn("shrink-0 transition-transform", open && "rotate-180")}
            />
            {t("dashboard_screen.analytics_title")}
          </CollapsibleTrigger>
        </h2>
        <p className="text-body text-text-secondary">{t("dashboard_screen.analytics_hint")}</p>
      </div>
      <CollapsibleContent className="flex flex-col gap-6">
        <PeriodBar />
        <AnalyticsCharts />
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
