import { useTranslation } from "react-i18next";
import { Banner } from "@pm/ui";
import { useUnsentPhotoCount } from "@/entities/photo";
import { countQueuedRows } from "@/entities/sku";
import { useOnline } from "@/shared/lib/network";
import { useLiveQuery } from "@/shared/lib/offline-db";

/**
 * «Нет связи, изменения сохранятся на телефоне» и «Не отправлено: N» (макет StateOffline, WA-4.05):
 * правки строк и фото, ещё не дошедшие до сервера. Со связью и пустой очередью не показывается.
 */
export function OfflineBanner() {
  const { t } = useTranslation();
  const online = useOnline();
  const rows = useLiveQuery(countQueuedRows, []) ?? 0;
  const photos = useUnsentPhotoCount();
  const pending = rows + photos;
  if (online && pending === 0) return null;
  return (
    <Banner
      variant="offline"
      className="mx-4"
      title={online ? t("app.offline.sending") : t("offline.offline")}
    >
      {pending > 0 ? t("app.offline.pending", { count: pending }) : null}
    </Banner>
  );
}
