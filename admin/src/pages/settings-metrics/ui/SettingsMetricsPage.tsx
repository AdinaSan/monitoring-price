import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/ui";
import { MetricsPanel } from "@/widgets/metrics-panel";

/** «Настройки → Метрики и формулы» (AD-5.11, Q-48): метрики дашбордов, индексов и выгрузки с редактором формул. */
export function SettingsMetricsPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <PageTitle size="sub">{t("sections.settings_metrics")}</PageTitle>
      <MetricsPanel />
    </div>
  );
}
