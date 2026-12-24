import {
  appIcons,
  Button,
  Card,
  Icon,
  ResponsiveSelect,
  StatusTag,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useIsMobile,
  type SelectOption,
} from "@pm/ui";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  NONE,
  placeCity,
  placeRegion,
  RegionCitySelect,
  useOurStore,
  useOurStores,
  useSetOurStoreArchived,
} from "@/entities/location";
import { useCanManageSettings } from "@/entities/session";
import { OurStoreDialog } from "@/features/edit-location";
import type { LocationStatus, OurStore, OurStoresQuery } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import {
  ArchivedTag,
  ConfirmAction,
  EntityMenu,
  ListPagination,
  ListState,
  MetaParts,
  SearchField,
} from "@/shared/ui";
import { SkuPricingStatusLine } from "./SkuPricingStatusLine";
import { OurStoreSheet } from "./OurStoreSheet";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
const STATUSES: readonly LocationStatus[] = ["active", "all", "archived"];

type Dialog =
  | { kind: "open"; id: string }
  | { kind: "edit"; id: string | null }
  | { kind: "archive"; store: OurStore };

/** Наши магазины (AD-2.08): список, создание, изменение, архив; карточка с парными маркетами и ценами по корзинам. */
export function OurStoresPanel() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isMobile = useIsMobile();
  const canManage = useCanManageSettings();
  const [q, setQ] = useState("");
  const [regionId, setRegionId] = useState(NONE);
  const [cityId, setCityId] = useState(NONE);
  const [status, setStatus] = useState<LocationStatus>("active");
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(q.trim(), SEARCH_DEBOUNCE_MS);
  const query = useMemo<OurStoresQuery>(
    () => ({
      page,
      page_size: PAGE_SIZE,
      status,
      ...(regionId === NONE ? {} : { region_id: regionId }),
      ...(cityId === NONE ? {} : { city_id: cityId }),
      ...(debouncedQ === "" ? {} : { q: debouncedQ }),
    }),
    [page, status, regionId, cityId, debouncedQ],
  );
  const stores = useOurStores(query);
  const archive = useSetOurStoreArchived();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const editing = useOurStore(dialog?.kind === "edit" ? dialog.id : null);
  const statusOptions: SelectOption[] = STATUSES.map((value) => ({
    value,
    label: t(`settings_common.archive_${value}`),
  }));
  const isFiltered = q !== "" || regionId !== NONE || cityId !== NONE || status !== "active";
  const reset = () => {
    setQ("");
    setRegionId(NONE);
    setCityId(NONE);
    setStatus("active");
    setPage(1);
  };
  const addButton = canManage ? (
    <Button onClick={() => setDialog({ kind: "edit", id: null })}>
      <Icon icon={appIcons.add} />
      {t("locations.our_add")}
    </Button>
  ) : null;
  const menu = (store: OurStore) =>
    canManage ? (
      <EntityMenu
        name={store.name}
        archived={store.archived_at !== null}
        onEdit={() => setDialog({ kind: "edit", id: store.id })}
        onArchive={() => setDialog({ kind: "archive", store })}
        onRestore={() => void archive.mutateAsync({ id: store.id, archived: false })}
      />
    ) : null;
  const open = (store: OurStore) => (
    <button
      type="button"
      onClick={() => setDialog({ kind: "open", id: store.id })}
      className="min-h-tap text-left text-body-strong underline-offset-3 hover:underline focus-visible:focus-ring"
    >
      {store.code} · {store.name}
    </button>
  );

  return (
    <section className="flex flex-col gap-4" aria-label={t("locations.tab_ours")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-prose text-body text-text-secondary">{t("locations.ours_lead")}</p>
        {addButton}
      </div>
      {canManage ? <SkuPricingStatusLine /> : null}
      <div className="flex flex-col gap-3">
        <SearchField
          value={q}
          onChange={(v) => {
            setQ(v);
            setPage(1);
          }}
          label={t("locations.our_search")}
          placeholder={t("locations.our_search")}
        />
        <RegionCitySelect
          withAny
          regionId={regionId}
          cityId={cityId}
          onRegionChange={(v) => {
            setRegionId(v);
            setPage(1);
          }}
          onCityChange={(v) => {
            setCityId(v);
            setPage(1);
          }}
        />
        <div className="sm:w-64">
          <ResponsiveSelect
            title={t("locations.filter_status")}
            placeholder={t("settings_common.archive_active")}
            options={statusOptions}
            value={status}
            onValueChange={(v) => {
              setStatus(STATUSES.find((s) => s === v) ?? "active");
              setPage(1);
            }}
          />
        </div>
      </div>
      <ListState
        isPending={stores.isPending}
        error={stores.error}
        onRetry={() => void stores.refetch()}
        items={stores.data?.items}
        isFiltered={isFiltered}
        onReset={reset}
        emptyTitle={t("locations.ours_empty_title")}
        emptyText={t("locations.ours_empty_text")}
        emptyAction={addButton}
      >
        {(items) => (
          <div aria-busy={stores.isFetching} className="flex flex-col gap-4">
            {isMobile ? (
              <ul className="flex flex-col gap-3">
                {items.map((store) => (
                  <li key={store.id}>
                    <Card className="gap-2 p-4">
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1 break-words">{open(store)}</div>
                        {menu(store)}
                      </div>
                      <p className="text-body text-text-secondary">
                        <MetaParts parts={[placeRegion(store, locale), placeCity(store, locale)]} />
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <StatusTag status="unchecked" icon={false}>
                          {t("locations.count_paired", { count: store.paired_stores_count })}
                        </StatusTag>
                        {store.archived_at ? <ArchivedTag /> : null}
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            ) : (
              <TableCard>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("locations.col_our_store")}</TableHead>
                      <TableHead>{t("locations.col_location")}</TableHead>
                      <TableHead numeric>{t("locations.col_paired")}</TableHead>
                      <TableHead numeric>{t("locations.col_prices")}</TableHead>
                      <TableHead>
                        <span className="sr-only">{t("settings_common.actions")}</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((store) => (
                      <TableRow key={store.id} inactive={store.archived_at !== null}>
                        <TableCell>
                          {open(store)} {store.archived_at ? <ArchivedTag /> : null}
                        </TableCell>
                        <TableCell>
                          <MetaParts
                            parts={[placeRegion(store, locale), placeCity(store, locale)]}
                          />
                        </TableCell>
                        <TableCell numeric>{store.paired_stores_count}</TableCell>
                        <TableCell numeric>{store.prices_count}</TableCell>
                        <TableCell className="text-right">{menu(store)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableCard>
            )}
            {stores.data ? <ListPagination meta={stores.data.meta} onPage={setPage} /> : null}
          </div>
        )}
      </ListState>
      {dialog?.kind === "open" ? <OurStoreSheet ourStoreId={dialog.id} onClose={close} /> : null}
      {dialog?.kind === "edit" && (dialog.id === null || editing.data) ? (
        <OurStoreDialog store={editing.data ?? null} onClose={close} />
      ) : null}
      <ConfirmAction
        open={dialog?.kind === "archive"}
        onClose={close}
        title={t("locations.our_archive_title", {
          name: dialog?.kind === "archive" ? dialog.store.name : "",
        })}
        description={t("locations.our_archive_text")}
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
