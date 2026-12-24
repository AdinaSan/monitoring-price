import { appIcons, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { placeCity, placeRegion, useSetStoreArchived } from "@/entities/location";
import { describeError, type Competitor, type Store } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { EntityMenu, MetaParts } from "@/shared/ui";
import type { OpenDialog, StoreSection } from "../model/dialog-state";
import { StorePurposeInfo } from "./StorePurposeInfo";

interface CompetitorStoreRowProps {
  competitor: Competitor;
  store: Store;
  canManage: boolean;
  onDialog: OpenDialog;
}

/** Маркет внутри конкурента: название и адрес, город, чем он является, меню действий. */
export function CompetitorStoreRow({
  competitor,
  store,
  canManage,
  onDialog,
}: CompetitorStoreRowProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const archive = useSetStoreArchived();
  const open = (section?: StoreSection) =>
    onDialog({ kind: "open_store", store, pricesDiffer: competitor.prices_differ, section });
  const restore = async () => {
    try {
      await archive.mutateAsync({ id: store.id, archived: false });
      toast.success(t("settings_common.restored_toast"));
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };

  return (
    <li className="flex items-start gap-2 border-t border-border py-3">
      <div className="grid min-w-0 flex-1 gap-x-4 gap-y-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,6fr)] lg:items-center">
        <div className="min-w-0 break-words">
          <button
            type="button"
            onClick={() => open()}
            className="min-h-tap cursor-pointer text-left text-body-strong underline-offset-3 hover:underline focus-visible:focus-ring"
          >
            {store.name}
          </button>
          {store.address ? <p className="text-label text-text-secondary">{store.address}</p> : null}
        </div>
        <p className="text-body text-text-secondary">
          <MetaParts parts={[placeCity(store, locale), placeRegion(store, locale)]} />
        </p>
        <StorePurposeInfo competitor={competitor} store={store} canManage={canManage} />
      </div>
      {canManage ? (
        <EntityMenu
          name={store.name}
          archived={store.archived_at !== null}
          onEdit={() => onDialog({ kind: "edit_store", store })}
          onArchive={() => onDialog({ kind: "archive_store", store })}
          onRestore={() => void restore()}
          extra={[
            {
              id: "pair",
              label: t("competitors.menu_pair"),
              icon: appIcons.home,
              onSelect: () => open("pair"),
            },
            ...(competitor.prices_differ
              ? []
              : [
                  {
                    id: "role",
                    label: t("competitors.menu_role"),
                    icon: appIcons.sort,
                    onSelect: () => open("role"),
                  },
                ]),
            {
              id: "baskets",
              label: t("competitors.menu_baskets"),
              icon: appIcons.basket,
              onSelect: () => open("baskets"),
            },
          ]}
        />
      ) : null}
    </li>
  );
}
