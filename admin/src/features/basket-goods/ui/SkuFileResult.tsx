import { appIcons, Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { COMPOSITION_LIST_MAX, type SkuCodesFileResult } from "@/shared/api";

/** Сколько кодов показываем: остальные видно в самом файле. */
const CODES_SHOWN = 5;

const codesLine = (codes: readonly string[], total: number) => {
  const shown = codes.slice(0, CODES_SHOWN).join(", ");
  return total > CODES_SHOWN ? `${shown}…` : shown;
};

/** Итог чтения файла: сколько SKU добавлено, каких кодов нет в справочнике или они в архиве. */
export function SkuFileResult({ result }: { result: SkuCodesFileResult }) {
  const { t } = useTranslation();
  const { items, unknown_count: unknown, archived_count: archived, over_limit: over } = result;
  return (
    <div className="flex flex-col gap-2">
      {items.length > 0 ? (
        <Banner icon={appIcons.success}>
          {t("basket_wizard.file_added", { count: items.length })}
        </Banner>
      ) : (
        <Banner variant="warning">{t("basket_wizard.file_none")}</Banner>
      )}
      {unknown > 0 ? (
        <Banner variant="warning" title={t("basket_wizard.file_unknown", { count: unknown })}>
          {codesLine(result.unknown_codes, unknown)}
        </Banner>
      ) : null}
      {archived > 0 ? (
        <Banner variant="warning" title={t("basket_wizard.file_archived", { count: archived })}>
          {codesLine(result.archived_codes, archived)}
        </Banner>
      ) : null}
      {over > 0 ? (
        <Banner variant="warning">
          {t("basket_wizard.file_over_limit", { count: over, max: COMPOSITION_LIST_MAX })}
        </Banner>
      ) : null}
    </div>
  );
}
