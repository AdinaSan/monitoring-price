import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { IconButton, appIcons } from "@pm/ui";

export interface ScannerHeaderProps {
  onClose: () => void;
  /** Кнопка фонарика, если камера его умеет. */
  torch?: ReactNode;
}

/** Шапка сканера (макет Scanner): «закрыть» слева, заголовок, справа — фонарик. */
export function ScannerHeader({ onClose, torch }: ScannerHeaderProps) {
  const { t } = useTranslation();
  return (
    <header className="flex min-h-header items-center gap-2 pr-3 pl-1">
      <IconButton
        icon={appIcons.close}
        label={t("app.scan.close")}
        onClick={onClose}
        className="text-on-ink"
      />
      <h1 className="flex-1 text-item font-bold">{t("app.scan.title")}</h1>
      {torch}
    </header>
  );
}
