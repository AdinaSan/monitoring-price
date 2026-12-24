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
import { CategoryFilter } from "./CategoryFilter";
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
 * Справочник SKU (Settings → SettingsCatalog): категории слева (на телефоне — селект), поиск и фильтры,
 * таблица или карточки, пагинация, добавление ручного SKU, управление категориями. Запись — только `settings.manage`.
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
  const List = isMobile ? SkuCards : SkuTable;

  return (
    <section className="flex flex-col gap-4" aria-label={t("sections.settings_skus")}>
      <p className="text-body text-text-secondary">{t("catalog.lead")}</p>
      <div className="flex flex-wrap items-center gap-3">
        {addButton}
        <Button variant="secondary" onClick={() => setCategoriesOpen(true)}>
          {t("catalog.categories_button")}
        </Button>
        <Button variant="secondary" asChild>
          <Link to={ROUTES.settingsSkusImport}>{t("catalog.upload_xlsx")}</Link>
        </Button>
      </div>
      {canManage ? (
        <SkuSetsSummary value={filters.set} onChange={(set) => update({ set })} />
      ) : null}
      {/* Колонка категорий — только на очень широком экране: рядом с меню настроек иначе сжимает таблицу. */}
      <div className="grid items-start gap-4 2xl:grid-cols-[14rem_minmax(0,1fr)]">
        <div className="hidden 2xl:block">
          <CategoryFilter
            variant="list"
            value={filters.categoryId}
            onChange={(categoryId) => update({ categoryId })}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="2xl:hidden">
            <CategoryFilter
              variant="select"
              value={filters.categoryId}
              onChange={(categoryId) => update({ categoryId })}
            />
          </div>
          <SkuFilters values={filters} onChange={update} />
          <ListState
            isPending={skus.isPending}
            error={skus.error}
            onRetry={() => void skus.refetch()}
            items={skus.data?.items}
            isFiltered={isFiltered}
            onReset={reset}
            emptyTitle={t("catalog.empty_title")}
            emptyText={t("catalog.empty_text")}
            emptyAction={addButton}
          >
            {(items) => (
              <div aria-busy={skus.isFetching} className="flex flex-col gap-4">
                <List
                  skus={items}
                  canManage={canManage}
                  onAction={(action, sku) => setActive({ action, sku })}
                />
                {skus.data ? <ListPagination meta={skus.data.meta} onPage={setPage} /> : null}
                <p className="text-label text-text-secondary">{t("catalog.foot")}</p>
              </div>
            )}
          </ListState>
        </div>
      </div>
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
