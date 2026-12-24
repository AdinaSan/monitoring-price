import { appIcons, Button, EmptyState } from "@pm/ui";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { basketPath, indexesHistoryPath, ROUTES } from "@/shared/config/routes";
import type { ImportKind, ImportView } from "../model/import-view";

interface ImportAppliedStepProps {
  kind: ImportKind;
  view: ImportView;
  onAgain: () => void;
}

/** Что изменилось: новая версия корзины, счётчики справочника или загруженная прошлая волна. */
function describe(t: TFunction, view: ImportView): string {
  const history = view.history?.result;
  if (history) {
    return t("xlsx_import.applied_history", {
      number: view.history?.number ?? 0,
      skus: history.skus,
      found: history.prices_found,
      total: history.prices_total,
    });
  }
  const pricing = view.pricing?.result;
  if (pricing) {
    return [
      pricing.prices ? t("sku_pricing.applied_prices", { ...pricing.prices }) : null,
      pricing.sales ? t("sku_pricing.applied_sales", { ...pricing.sales }) : null,
    ]
      .filter((part) => part !== null)
      .join(" ");
  }
  const competitors = view.competitors?.result;
  if (competitors) {
    return t("competitors.import_applied", {
      competitors: competitors.competitors_created,
      stores: competitors.stores_created,
      unchanged: competitors.unchanged,
    });
  }
  const result = view.basket?.result;
  if (result) {
    return t("xlsx_import.applied_basket", {
      version: result.version.version,
      count: result.items_count,
      replaced: result.superseded_version
        ? t("xlsx_import.applied_replaced", { version: result.superseded_version.version })
        : "",
    });
  }
  const sku = t("xlsx_import.applied_sku", {
    created: view.skuResult?.created ?? 0,
    updated: view.skuResult?.updated ?? 0,
    unchanged: view.skuResult?.unchanged ?? 0,
  });
  // Новые категории (созданные по названию из файла) — отдельной фразой.
  const newCategories = view.skuResult?.categories_created ?? 0;
  return newCategories > 0
    ? `${sku} ${t("xlsx_import.applied_sku_categories", { count: newCategories })}`
    : sku;
}

const OPEN_LABEL = {
  sku: "xlsx_import.open_catalog",
  basket: "xlsx_import.open_basket",
  history: "xlsx_import.open_indexes",
  pricing: "sku_pricing.back",
  competitor: "competitors.import_open",
} as const satisfies Record<ImportKind["type"], string>;

function openPath(kind: ImportKind): string {
  if (kind.type === "basket") return basketPath(kind.basketId);
  if (kind.type === "pricing") return ROUTES.settingsOurStores;
  if (kind.type === "competitor") return ROUTES.settingsCompetitors;
  return kind.type === "history" ? indexesHistoryPath : ROUTES.settingsSkus;
}

/** После применения: итог и переходы дальше. */
export function ImportAppliedStep({ kind, view, onAgain }: ImportAppliedStepProps) {
  const { t } = useTranslation();
  return (
    <EmptyState
      tone="success"
      icon={appIcons.success}
      title={t("xlsx_import.applied_title")}
      description={describe(t, view)}
      actions={
        <>
          <Button asChild>
            <Link to={openPath(kind)}>{t(OPEN_LABEL[kind.type])}</Link>
          </Button>
          <Button variant="secondary" onClick={onAgain}>
            {t("xlsx_import.upload_next")}
          </Button>
        </>
      }
    />
  );
}
