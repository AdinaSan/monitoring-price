import { useTranslation } from "react-i18next";
import { useRealtimeStatus } from "@/shared/lib/sse";

/**
 * Связь с живыми событиями (AD-3.01): виден только при переподключении — данные на экране могут
 * отставать. В обычной работе и в dev-моке без SSE ничего не показывает.
 */
export function LiveIndicator() {
  const { t } = useTranslation();
  const status = useRealtimeStatus();
  if (status !== "reconnecting") return null;
  return (
    <span role="status" className="flex items-center gap-2 text-label text-text-secondary">
      <span aria-hidden className="size-2 rounded-pill bg-sku-warning-fg" />
      <span className="hidden md:inline">{t("header.live_reconnecting")}</span>
      <span className="sr-only md:hidden">{t("header.live_reconnecting")}</span>
    </span>
  );
}
