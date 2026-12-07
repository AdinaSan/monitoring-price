import { appIcons, Button, Icon } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSetStoreArchived, useStore, useStores } from "@/entities/location";
import { useCanManageSettings } from "@/entities/session";
import { StoreDialog } from "@/features/edit-location";
import type { Store } from "@/shared/api";
import { ConfirmAction, ListPagination, ListState } from "@/shared/ui";
import { useStoreFilters } from "../model/use-store-filters";
import { StoreFilters } from "./StoreFilters";
import { StoreList } from "./StoreList";
import { StoreSheet } from "./StoreSheet";

type Dialog =
  | { kind: "open"; id: string }
  | { kind: "edit"; id: string | null }
  | { kind: "archive"; store: Store };

/** Маркеты конкурентов (AD-2.05): фильтры, список, карточка с корзинами и парой, создание, изменение, архив. */
export function StoresPanel() {
  const { t } = useTranslation();
  const canManage = useCanManageSettings();
  const { filters, query, update, reset, setPage, isFiltered } = useStoreFilters();
  const stores = useStores(query);
  const archive = useSetStoreArchived();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const editing = useStore(dialog?.kind === "edit" ? dialog.id : null);
  const addButton = canManage ? (
    <Button onClick={() => setDialog({ kind: "edit", id: null })}>
      <Icon icon={appIcons.add} />
      {t("locations.store_add")}
    </Button>
  ) : null;

  return (
    <section className="flex flex-col gap-4" aria-label={t("locations.tab_markets")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-prose text-body text-text-secondary">{t("locations.markets_lead")}</p>
        {addButton}
      </div>
      <StoreFilters values={filters} onChange={update} />
      <ListState
        isPending={stores.isPending}
        error={stores.error}
        onRetry={() => void stores.refetch()}
        items={stores.data?.items}
        isFiltered={isFiltered}
        onReset={reset}
        emptyTitle={t("locations.stores_empty_title")}
        emptyText={t("locations.stores_empty_text")}
        emptyAction={addButton}
      >
        {(items) => (
          <div aria-busy={stores.isFetching} className="flex flex-col gap-4">
            <StoreList
              stores={items}
              canManage={canManage}
              onOpen={(store) => setDialog({ kind: "open", id: store.id })}
              onEdit={(store) => setDialog({ kind: "edit", id: store.id })}
              onArchive={(store) => setDialog({ kind: "archive", store })}
              onRestore={(store) => void archive.mutateAsync({ id: store.id, archived: false })}
            />
            {stores.data ? <ListPagination meta={stores.data.meta} onPage={setPage} /> : null}
          </div>
        )}
      </ListState>
      {dialog?.kind === "open" ? <StoreSheet storeId={dialog.id} onClose={close} /> : null}
      {dialog?.kind === "edit" && (dialog.id === null || editing.data) ? (
        <StoreDialog store={editing.data ?? null} onClose={close} />
      ) : null}
      <ConfirmAction
        open={dialog?.kind === "archive"}
        onClose={close}
        title={t("locations.store_archive_title", {
          name: dialog?.kind === "archive" ? dialog.store.name : "",
        })}
        description={t("locations.store_archive_text")}
        confirmLabel={t("settings_common.archive")}
        destructive
        successMessage={t("settings_common.archived_toast")}
        run={() =>
          dialog?.kind === "archive"
            ? archive.mutateAsync({ id: dialog.store.id, archived: true })
            : Promise.resolve()
        }
      />
    </section>
  );
}
