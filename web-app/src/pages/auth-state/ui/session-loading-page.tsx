import { useTranslation } from "react-i18next";
import { Spinner } from "@pm/ui";

/** Полноэкранная загрузка, пока идёт вход по initData. Маршруты в это время не рендерятся. */
export function SessionLoadingPage() {
  const { t } = useTranslation();
  return (
    <main className="grid min-h-dvh place-items-center bg-surface-1" aria-busy="true">
      <Spinner size="lg" label={t("common.loading")} />
    </main>
  );
}
