import { appIcons, Button, Icon, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useSetSkuArchived, useSkus } from "@/entities/catalog";
import { useCanManageSettings } from "@/entities/session";
import { CategoriesDialog } from "@/features/manage-categories";
import { SkuDialog } from "@/features/edit-sku";
import type { Sku } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { ConfirmAction, ListPagination, ListState } from "@/shared/ui";
import { useSkuFilters } from "../model/use-sku-filters";
import { LinkedSkuDialog } from "./LinkedSkuDialog";
import { SkuCards } from "./SkuCards";
import { SkuFilters } from "./SkuFilters";
import type { SkuAction } from "./SkuRowMenu";
import { SkuSetsSummary } from "./SkuSetsSummary";
import { SkuTable } from "./SkuTable";

interface Active {
  action: SkuAction;
  sku: Sku;
}

/**
 * Справочник SKU (Settings → SettingsCatalog): наборы с пробелами в ценах, поиск с категорией, остальные
 * фильтры по кнопке, таблица или карточки, добавление ручного SKU, категории. Запись — только `settings.manage`.
 */
export function SkusCatalog() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const canManage = useCanManageSettings();
  const { filters, query, update, reset, setPage, isFiltered } = useSkuFilters();
  const skus = useSkus(query);
  const setArchived = useSetSkuArchived();
  const [creating, setCreating] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [active, setActive] = useState<Active | null>(null);
  const close = () => setActive(null);

  const addButton = canManage ? (
    <Button onClick={() => setCreating(true)}>
      <Icon icon={appIcons.add} />
      {t("catalog.add_manual")}
    </Button>
  ) : null;
  const uploadButton = (
    <Button variant="secondary" asChild>
      <Link to={ROUTES.settingsSkusImport}>{t("catalog.upload_xlsx")}</Link>
    </Button>
  );
  const List = isMobile ? SkuCards : SkuTable;

  return (
    <section className="flex flex-col gap-4" aria-label={t("sections.settings_skus")}>
      <div className="flex flex-wrap items-center gap-3">
        {addButton}
        {uploadButton}
        <Button variant="link" onClick={() => setCategoriesOpen(true)}>
          {t("catalog.categories_button")}
        </Button>
      </div>
      {canManage ? (
        <SkuSetsSummary value={filters.set} onChange={(set) => update({ set })} />
      ) : null}
      <SkuFilters values={filters} onChange={update} onReset={reset} />
      <ListState
        isPending={skus.isPending}
        error={skus.error}
        onRetry={() => void skus.refetch()}
        items={skus.data?.items}
        isFiltered={isFiltered}
        onReset={reset}
        emptyTitle={t("catalog.empty_title")}
        emptyText={t("catalog.empty_text")}
        emptyAction={canManage ? uploadButton : null}
      >
        {(items) => (
          <div aria-busy={skus.isFetching} className="flex flex-col gap-4">
            <List
              skus={items}
              canManage={canManage}
              onAction={(action, sku) => setActive({ action, sku })}
            />
            {skus.data ? <ListPagination meta={skus.data.meta} onPage={setPage} /> : null}
          </div>
        )}
      </ListState>
      {canManage ? <LinkedSkuDialog /> : null}
      <SkuDialog sku={null} open={creating} onOpenChange={setCreating} />
      {active?.action === "edit" ? (
        <SkuDialog sku={active.sku} open onOpenChange={(open) => !open && close()} />
      ) : null}
      <ConfirmAction
        open={active !== null && active.action !== "edit"}
        onClose={close}
        title={t(active?.action === "restore" ? "catalog.restore_title" : "catalog.archive_title", {
          name: active?.sku.name ?? "",
        })}
        description={t(
          active?.action === "restore" ? "catalog.restore_text" : "catalog.archive_text",
        )}
        confirmLabel={t(
          active?.action === "restore" ? "settings_common.restore" : "settings_common.archive",
        )}
        destructive={active?.action === "archive"}
        successMessage={t(
          active?.action === "restore"
            ? "settings_common.restored_toast"
            : "settings_common.archived_toast",
        )}
        run={() =>
          active
            ? setArchived.mutateAsync({ id: active.sku.id, archived: active.action === "archive" })
            : Promise.resolve()
        }
      />
      <CategoriesDialog open={categoriesOpen} onOpenChange={setCategoriesOpen} />
    </section>
  );
}
