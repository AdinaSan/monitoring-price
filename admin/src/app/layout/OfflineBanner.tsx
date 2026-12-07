import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useOnline } from "@/shared/lib/use-online";

/** Плашка «Нет связи» (States): данные на экране могут быть устаревшими, действия не сохранятся. */
export function OfflineBanner() {
  const { t } = useTranslation();
  if (useOnline()) return null;
  return (
    <Banner variant="offline" title={t("states.offline_title")}>
      {t("states.offline_text")}
    </Banner>
  );
}
