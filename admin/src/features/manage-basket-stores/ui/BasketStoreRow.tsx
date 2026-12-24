import { appIcons, IconButton, ResponsiveMenu, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionName } from "@/entities/region";
import type { BasketStore } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ArchivedTag, MetaParts } from "@/shared/ui";

/** Подпись «Кто собирает»: закреплённый оператор, операторы корзины этого региона (достанется одному) или никто. */
function collectorKey({ operator_source: source, operators }: BasketStore) {
  if (source === "store") return "baskets.collector_pinned";
  if (source === null) return "baskets.collector_none";
  return operators.length > 1 ? "baskets.collector_one_of" : "baskets.collector_basket";
}

function StoreCollectors({ store }: { store: BasketStore }) {
  const { t } = useTranslation();
  const names = store.operators.map((operator) => operator.full_name).join(", ");
  return (
    <span className="text-label text-text-secondary">{t(collectorKey(store), { names })}</span>
  );
}

interface BasketStoreRowProps {
  store: BasketStore;
  canEdit: boolean;
  onAssign: () => void;
  onUnbind: () => void;
}

/** Маркет корзины: сеть, город, кто собирает; меню — закрепить оператора или отвязать маркет. */
export function BasketStoreRow({ store, canEdit, onAssign, onUnbind }: BasketStoreRowProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const actions = `${t("settings_common.actions")}: ${store.name}`;
  return (
    <li className="flex min-h-tap items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-body-strong break-words">{store.name}</span>
        <span className="flex flex-wrap items-center gap-2 text-label text-text-secondary">
          <MetaParts
            parts={[store.chain.name, store.city_name, regionName(store.region, locale)]}
          />
          {store.archived ? <ArchivedTag /> : null}
          {store.chain.is_competitor ? null : (
            <StatusTag status="warning">{t("baskets.not_competitor")}</StatusTag>
          )}
        </span>
        <StoreCollectors store={store} />
      </div>
      {canEdit ? (
        <ResponsiveMenu
          title={store.name}
          aria-label={actions}
          align="end"
          trigger={<IconButton icon={appIcons.more} label={actions} />}
          items={[
            {
              id: "assign",
              label: t(
                store.operator_source === "store" ? "baskets.pin_change" : "baskets.pin_operator",
              ),
              icon: appIcons.edit,
              onSelect: onAssign,
            },
            { type: "separator", id: "sep" },
            {
              id: "unbind",
              label: t("baskets.unbind_short"),
              icon: appIcons.delete,
              destructive: true,
              onSelect: onUnbind,
            },
          ]}
        />
      ) : null}
    </li>
  );
}
