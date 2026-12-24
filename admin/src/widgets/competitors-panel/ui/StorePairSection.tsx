import { Banner, Button, ResponsiveSelect, toast, type SelectOption } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NONE, NoOurStoreNote, useOurStores, useSetStorePair } from "@/entities/location";
import { describeError, type StoreDetail } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

const OUR_STORES_PAGE_SIZE = 100;

interface StorePairSectionProps {
  store: StoreDetail;
  canManage: boolean;
}

/**
 * Пара «наш магазин — маркет» для PI базара: цена сравнивается с ценой парного нашего магазина по позиции корзины
 * (ТЗ §6). Выбор ограничен действующими нашими магазинами того же региона; сервер проверяет это ещё раз.
 */
export function StorePairSection({ store, canManage }: StorePairSectionProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const setPair = useSetStorePair();
  const ours = useOurStores({
    region_id: store.region_id,
    status: "active",
    page_size: OUR_STORES_PAGE_SIZE,
  });
  const [picked, setPicked] = useState(store.our_store?.id ?? NONE);
  const [error, setError] = useState<string | null>(null);
  const options: SelectOption[] = [
    { value: NONE, label: t("locations.pair_none") },
    ...(ours.data?.items ?? []).map((item) => ({
      value: item.id,
      label: `${item.code} · ${item.name}`,
    })),
  ];
  const changed = picked !== (store.our_store?.id ?? NONE);

  const save = async () => {
    setError(null);
    try {
      await setPair.mutateAsync({ id: store.id, ourStoreId: picked === NONE ? null : picked });
      toast.success(t("locations.pair_saved"));
    } catch (failure) {
      setError(describeError(failure, locale));
    }
  };

  return (
    <section aria-label={t("locations.pair_title")} className="flex flex-col gap-3">
      <h3 className="text-body-strong">{t("locations.pair_title")}</h3>
      <p className="text-label text-text-secondary">
        {t("locations.pair_hint", { kind: t(`locations.kind_${store.kind}`) })}
      </p>
      {error ? <Banner variant="error">{error}</Banner> : null}
      <ResponsiveSelect
        title={t("locations.pair_title")}
        searchable
        placeholder={t("locations.pair_none")}
        options={options}
        value={picked}
        disabled={!canManage || store.archived_at !== null}
        onValueChange={setPicked}
      />
      {ours.data?.items.length === 0 ? <NoOurStoreNote /> : null}
      {canManage ? (
        <div className="flex flex-wrap gap-2">
          <Button disabled={!changed} loading={setPair.isPending} onClick={() => void save()}>
            {t("locations.pair_save")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
