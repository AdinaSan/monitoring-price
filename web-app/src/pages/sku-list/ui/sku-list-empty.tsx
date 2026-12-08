import { useTranslation } from "react-i18next";
import { Button, EmptyState, appIcons } from "@pm/ui";

export interface SkuListEmptyProps {
  onReset: () => void;
  onScan: () => void;
}

/** «Ничего не найдено» (макет StateEmptySearch): «Сбросить поиск» и «Сканировать» (сканер штрихкода). */
export function SkuListEmpty({ onReset, onScan }: SkuListEmptyProps) {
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
          <Button onClick={onScan}>{t("common.scan")}</Button>
        </>
      }
    />
  );
}
