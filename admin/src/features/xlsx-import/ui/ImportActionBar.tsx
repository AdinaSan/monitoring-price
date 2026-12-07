import { Banner, Button } from "@pm/ui";
import { useTranslation } from "react-i18next";

interface ImportActionBarProps {
  canApply: boolean;
  applyLabel: string;
  applying: boolean;
  busy: boolean;
  onApply: () => void;
  onCancel: () => void;
  onReupload: () => void;
}

/** Действия над проверенным файлом: «Применить» доступно только без ошибок, иначе — пояснение и «Загрузить исправленный файл». */
export function ImportActionBar({
  canApply,
  applyLabel,
  applying,
  busy,
  onApply,
  onCancel,
  onReupload,
}: ImportActionBarProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3">
      {canApply ? null : <Banner variant="error">{t("xlsx_import.apply_blocked")}</Banner>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button disabled={!canApply || busy} loading={applying} onClick={onApply}>
          {applyLabel}
        </Button>
        {canApply ? null : (
          <Button variant="secondary" disabled={busy} onClick={onReupload}>
            {t("xlsx_import.reupload")}
          </Button>
        )}
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          {t("xlsx_import.cancel")}
        </Button>
      </div>
    </div>
  );
}
