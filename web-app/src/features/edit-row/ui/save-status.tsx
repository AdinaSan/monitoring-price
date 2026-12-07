import { useTranslation } from "react-i18next";
import { Button, Icon, appIcons } from "@pm/ui";
import type { SaveStatus as Status } from "../model/use-row-editor";

export interface SaveStatusProps {
  status: Status;
  onRetry: () => void;
}

/**
 * Строка над главной кнопкой: «Сохранено автоматически» / «Сохраняем…» / «Не сохранено · Повторить» /
 * «Не сохранено: исправьте ошибку».
 */
export function SaveStatus({ status, onRetry }: SaveStatusProps) {
  const { t } = useTranslation();
  if (status === "error") {
    return (
      <span
        role="alert"
        className="flex items-center justify-center gap-2 text-label text-brand-red"
      >
        <Icon icon={appIcons.error} size="sm" />
        {t("app.card.save_failed")}
        <Button variant="link" size="sm" onClick={onRetry}>
          {t("app.auth.retry")}
        </Button>
      </span>
    );
  }
  if (status === "queued") {
    return (
      <span
        role="status"
        className="flex items-center justify-center gap-1 text-label text-text-secondary"
      >
        <Icon icon={appIcons.offline} size="sm" />
        {t("app.offline.saved_on_phone")}
      </span>
    );
  }
  if (status === "invalid") {
    return (
      <span
        role="status"
        className="flex items-center justify-center gap-1 text-label text-brand-red"
      >
        <Icon icon={appIcons.error} size="sm" />
        {t("app.card.not_saved_invalid")}
      </span>
    );
  }
  return (
    <span
      role="status"
      className="flex items-center justify-center gap-1 text-label text-text-secondary"
    >
      <Icon icon={status === "saving" ? appIcons.loading : appIcons.check} size="sm" />
      {status === "saving" ? t("app.card.saving") : t("offline.autosaved")}
    </span>
  );
}
