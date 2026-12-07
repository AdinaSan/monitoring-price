import { useTranslation } from "react-i18next";
import { StubScreen } from "@/shared/ui/stub-screen";

/** Сводка по завершении сбора — заглушка (WA-4.07). */
export function SummaryPage() {
  const { t } = useTranslation();
  return <StubScreen title={t("app.screens.summary")} />;
}
