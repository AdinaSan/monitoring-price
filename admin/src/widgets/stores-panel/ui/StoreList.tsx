import {
  Card,
  StatusTag,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useIsMobile,
} from "@pm/ui";
import { useTranslation } from "react-i18next";
import { placeCity, placeRegion, StoreRoleTag } from "@/entities/location";
import type { Store } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ArchivedTag, EntityMenu, MetaParts } from "@/shared/ui";

interface StoreListProps {
  stores: readonly Store[];
  canManage: boolean;
  onOpen: (store: Store) => void;
  onEdit: (store: Store) => void;
  onArchive: (store: Store) => void;
  onRestore: (store: Store) => void;
}

function Tags({ store }: { store: Store }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap gap-1">
      <StatusTag status={store.kind === "bazaar" ? "promo" : "variant"} icon={false}>
        {t(`locations.kind_${store.kind}`)}
      </StatusTag>
      {store.our_store ? (
        <StatusTag status="checked">
          {t("locations.paired_with", { code: store.our_store.code })}
        </StatusTag>
      ) : (
        <StatusTag status="unchecked" icon={false}>
          {t("locations.no_pair")}
        </StatusTag>
      )}
      <StoreRoleTag role={store.role} reserveMode={store.reserve_mode} />
      {store.archived_at ? <ArchivedTag /> : null}
    </div>
  );
}

/** Маркеты конкурентов: таблица на десктопе, карточки на телефоне; строка открывает карточку маркета. */
export function StoreList({
  stores,
  canManage,
  onOpen,
  onEdit,
  onArchive,
  onRestore,
}: StoreListProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isMobile = useIsMobile();
  const menu = (store: Store) =>
    canManage ? (
      <EntityMenu
        name={store.name}
        archived={store.archived_at !== null}
        onEdit={() => onEdit(store)}
        onArchive={() => onArchive(store)}
        onRestore={() => onRestore(store)}
      />
    ) : null;
  const open = (store: Store) => (
    <button
      type="button"
      onClick={() => onOpen(store)}
      className="min-h-tap text-left text-body-strong underline-offset-3 hover:underline focus-visible:focus-ring"
    >
      {store.name}
    </button>
  );

  if (isMobile) {
    return (
      <ul className="flex flex-col gap-3">
        {stores.map((store) => (
          <li key={store.id}>
            <Card className="gap-2 p-4">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1 break-words">{open(store)}</div>
                {menu(store)}
              </div>
              <p className="text-body text-text-secondary">
                <MetaParts parts={[placeRegion(store, locale), placeCity(store, locale)]} />
              </p>
              <Tags store={store} />
            </Card>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("locations.col_store")}</TableHead>
            <TableHead>{t("locations.col_location")}</TableHead>
            <TableHead>{t("locations.col_pair")}</TableHead>
            <TableHead numeric>{t("locations.col_baskets")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("settings_common.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {stores.map((store) => (
            <TableRow key={store.id} inactive={store.archived_at !== null}>
              <TableCell>
                {open(store)}
                <p className="text-label text-text-secondary">{store.address}</p>
              </TableCell>
              <TableCell>
                <MetaParts parts={[placeRegion(store, locale), placeCity(store, locale)]} />
              </TableCell>
              <TableCell>
                <Tags store={store} />
              </TableCell>
              <TableCell numeric>{store.baskets_count}</TableCell>
              <TableCell className="text-right">{menu(store)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
