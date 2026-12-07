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
import { useChains, useSetChainArchived } from "@/entities/location";
import { useCanManageSettings } from "@/entities/session";
import { ChainDialog } from "@/features/edit-location";
import {
  CHAIN_KINDS,
  type Chain,
  type ChainKind,
  type ChainsQuery,
  type LocationStatus,
} from "@/shared/api";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import {
  ArchivedTag,
  ConfirmAction,
  EntityMenu,
  ListPagination,
  ListState,
  SearchField,
} from "@/shared/ui";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
const ANY = "any";
const STATUSES: readonly LocationStatus[] = ["active", "all", "archived"];

type Dialog = { kind: "edit"; chain: Chain | null } | { kind: "archive"; chain: Chain };

function KindTag({ kind }: { kind: ChainKind }) {
  const { t } = useTranslation();
  return (
    <StatusTag status={kind === "bazaar" ? "promo" : "variant"} icon={false}>
      {t(`locations.kind_${kind}`)}
    </StatusTag>
  );
}

/** Сети и базары (AD-2.05): вид, число маркетов, создание, изменение; архив сети архивирует и её маркеты. */
export function ChainsPanel() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const canManage = useCanManageSettings();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<ChainKind | typeof ANY>(ANY);
  const [status, setStatus] = useState<LocationStatus>("active");
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(q.trim(), SEARCH_DEBOUNCE_MS);
  const query = useMemo<ChainsQuery>(
    () => ({
      page,
      page_size: PAGE_SIZE,
      status,
      ...(kind === ANY ? {} : { kind }),
      ...(debouncedQ === "" ? {} : { q: debouncedQ }),
    }),
    [page, status, kind, debouncedQ],
  );
  const chains = useChains(query);
  const archive = useSetChainArchived();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const isFiltered = q !== "" || kind !== ANY || status !== "active";
  const reset = () => {
    setQ("");
    setKind(ANY);
    setStatus("active");
    setPage(1);
  };
  const kindOptions: SelectOption[] = [
    { value: ANY, label: t("locations.kind_any") },
    ...CHAIN_KINDS.map((value) => ({ value, label: t(`locations.kind_${value}`) })),
  ];
  const statusOptions: SelectOption[] = STATUSES.map((value) => ({
    value,
    label: t(`settings_common.archive_${value}`),
  }));
  const menu = (chain: Chain) =>
    canManage ? (
      <EntityMenu
        name={chain.name}
        archived={chain.archived_at !== null}
        onEdit={() => setDialog({ kind: "edit", chain })}
        onArchive={() => setDialog({ kind: "archive", chain })}
        onRestore={() => void archive.mutateAsync({ id: chain.id, archived: false })}
      />
    ) : null;
  const addButton = canManage ? (
    <Button onClick={() => setDialog({ kind: "edit", chain: null })}>
      <Icon icon={appIcons.add} />
      {t("locations.chain_add")}
    </Button>
  ) : null;

  return (
    <section className="flex flex-col gap-4" aria-label={t("locations.tab_chains")}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_14rem_14rem_auto]">
        <SearchField
          value={q}
          onChange={(v) => {
            setQ(v);
            setPage(1);
          }}
          label={t("locations.chain_search")}
          placeholder={t("locations.chain_search")}
        />
        <ResponsiveSelect
          title={t("locations.f_kind")}
          placeholder={t("locations.kind_any")}
          options={kindOptions}
          value={kind}
          onValueChange={(v) => {
            setKind(CHAIN_KINDS.find((k) => k === v) ?? ANY);
            setPage(1);
          }}
        />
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
        {addButton}
      </div>
      <ListState
        isPending={chains.isPending}
        error={chains.error}
        onRetry={() => void chains.refetch()}
        items={chains.data?.items}
        isFiltered={isFiltered}
        onReset={reset}
        emptyTitle={t("locations.chains_empty_title")}
        emptyText={t("locations.chains_empty_text")}
        emptyAction={addButton}
      >
        {(items) => (
          <div className="flex flex-col gap-4">
            {isMobile ? (
              <ul className="flex flex-col gap-3">
                {items.map((chain) => (
                  <li key={chain.id}>
                    <Card className="gap-2 p-4">
                      <div className="flex items-start gap-2">
                        <p className="text-body-strong min-w-0 flex-1 break-words">{chain.name}</p>
                        {menu(chain)}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <KindTag kind={chain.kind} />
                        {chain.archived_at ? <ArchivedTag /> : null}
                      </div>
                      <p className="text-body text-text-secondary">
                        {t("locations.count_stores", { count: chain.stores_count })}
                      </p>
                    </Card>
                  </li>
                ))}
              </ul>
            ) : (
              <TableCard className="relative">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("locations.col_chain")}</TableHead>
                      <TableHead>{t("locations.f_kind")}</TableHead>
                      <TableHead numeric>{t("locations.col_stores")}</TableHead>
                      <TableHead>
                        <span className="sr-only">{t("settings_common.actions")}</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((chain) => (
                      <TableRow key={chain.id} inactive={chain.archived_at !== null}>
                        <TableCell className="text-body-strong">
                          {chain.name} {chain.archived_at ? <ArchivedTag /> : null}
                        </TableCell>
                        <TableCell>
                          <KindTag kind={chain.kind} />
                        </TableCell>
                        <TableCell numeric>{chain.stores_count}</TableCell>
                        <TableCell className="text-right">{menu(chain)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableCard>
            )}
            {chains.data ? <ListPagination meta={chains.data.meta} onPage={setPage} /> : null}
          </div>
        )}
      </ListState>
      {dialog?.kind === "edit" ? <ChainDialog chain={dialog.chain} onClose={close} /> : null}
      <ConfirmAction
        open={dialog?.kind === "archive"}
        onClose={close}
        title={t("locations.chain_archive_title", {
          name: dialog?.kind === "archive" ? dialog.chain.name : "",
        })}
        description={t("locations.chain_archive_text", {
          count: dialog?.kind === "archive" ? dialog.chain.stores_count : 0,
        })}
        confirmLabel={t("settings_common.archive")}
        destructive
        successMessage={t("settings_common.archived_toast")}
        run={() =>
          dialog?.kind === "archive"
            ? archive.mutateAsync({ id: dialog.chain.id, archived: true })
            : Promise.resolve()
        }
      />
    </section>
  );
}
