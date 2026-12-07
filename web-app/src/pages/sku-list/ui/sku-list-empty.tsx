import { useTranslation } from "react-i18next";
import { Button, EmptyState, appIcons } from "@pm/ui";

export interface SkuListEmptyProps {
  onReset: () => void;
}

/**
 * «Ничего не найдено» (макет StateEmptySearch): «Сбросить поиск» и «Сканировать». Сканер — этап 2,
 * поэтому кнопка отключена и под ней стоит короткая подсказка.
 */
export function SkuListEmpty({ onReset }: SkuListEmptyProps) {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon={appIcons.searchEmpty}
      title={t("app.sku.empty_title")}
      description={t("app.sku.empty_text")}
      actions={
        <>
          <Button variant="secondary" onClick={onReset}>
            {t("app.sku.reset_search")}
          </Button>
          <Button disabled aria-describedby="scan-later-hint">
            {t("common.scan")}
          </Button>
          <p id="scan-later-hint" className="w-full text-label text-text-secondary">
            {t("app.sku.scan_later")}
          </p>
        </>
      }
    />
  );
}
