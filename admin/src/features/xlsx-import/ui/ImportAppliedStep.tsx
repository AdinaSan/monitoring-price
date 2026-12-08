import { appIcons, Button, EmptyState } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { basketPath, ROUTES } from "@/shared/config/routes";
import type { ImportKind, ImportView } from "../model/import-view";

interface ImportAppliedStepProps {
  kind: ImportKind;
  view: ImportView;
  onAgain: () => void;
}

/** После применения: что изменилось (новая и заменённая версия или счётчики справочника) и переходы дальше. */
export function ImportAppliedStep({ kind, view, onAgain }: ImportAppliedStepProps) {
  const { t } = useTranslation();
  const result = view.basket?.result;
  const description = result
    ? t("xlsx_import.applied_basket", {
        version: result.version.version,
        count: result.items_count,
        replaced: result.superseded_version
          ? t("xlsx_import.applied_replaced", { version: result.superseded_version.version })
          : "",
      })
    : t("xlsx_import.applied_sku", {
        created: view.skuResult?.created ?? 0,
        updated: view.skuResult?.updated ?? 0,
        unchanged: view.skuResult?.unchanged ?? 0,
      });
  // Новые категории (созданные по названию из файла) — отдельной фразой.
  const newCategories = view.skuResult?.categories_created ?? 0;
  const categoriesNote =
    newCategories > 0
      ? ` ${t("xlsx_import.applied_sku_categories", { count: newCategories })}`
      : "";
  return (
    <EmptyState
      tone="success"
      icon={appIcons.success}
      title={t("xlsx_import.applied_title")}
      description={`${description}${categoriesNote}`}
      actions={
        <>
          <Button asChild>
            <Link to={kind.type === "basket" ? basketPath(kind.basketId) : ROUTES.settingsSkus}>
              {t(kind.type === "basket" ? "xlsx_import.open_basket" : "xlsx_import.open_catalog")}
            </Link>
          </Button>
          <Button variant="secondary" onClick={onAgain}>
            {t("xlsx_import.upload_next")}
          </Button>
        </>
      }
    />
  );
}
