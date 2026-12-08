import { useTranslation } from "react-i18next";
import { Button, Icon, Spinner, appIcons } from "@pm/ui";
import type { CameraStatus } from "../model/camera-status";

export interface CameraNoticeProps {
  status: CameraStatus;
  onRetry: () => void;
}

/**
 * Что с камерой, когда она не показывает кадр: включается; нет доступа (запрет в Telegram или
 * в настройках телефона); недоступна (нет камеры, WebView без `getUserMedia`). Ручной ввод — ниже.
 */
export function CameraNotice({ status, onRetry }: CameraNoticeProps) {
  const { t } = useTranslation();
  if (status === "scanning") return null;
  if (status === "starting") {
    return (
      <p
        role="status"
        className="absolute inset-x-4 bottom-4 flex items-center justify-center gap-2 text-body text-on-ink"
      >
        <Spinner />
        {t("app.scan.starting")}
      </p>
    );
  }
  const denied = status === "denied";
  return (
    <div
      role="alert"
      className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-on-ink"
    >
      <Icon icon={appIcons.camera} size="lg" />
      <p className="text-body-strong">
        {denied ? t("app.scan.denied_title") : t("app.scan.unavailable_title")}
      </p>
      <p className="max-w-70 text-body text-neutral-80">
        {denied ? t("app.scan.denied_text") : t("app.scan.unavailable_text")}
      </p>
      <Button variant="secondary" className="mt-2" onClick={onRetry}>
        {t("app.scan.retry")}
      </Button>
    </div>
  );
}
