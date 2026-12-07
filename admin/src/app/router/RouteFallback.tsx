import { Spinner } from "@pm/ui";
import { useTranslation } from "react-i18next";

/** Показывается, пока грузится первый маршрут. */
export function RouteFallback() {
  const { t } = useTranslation();
  return (
    <div className="grid min-h-dvh place-items-center bg-bg-page text-ink">
      <Spinner size="lg" label={t("common.loading")} />
    </div>
  );
}
