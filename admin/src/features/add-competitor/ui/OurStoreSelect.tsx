import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { NONE, useOurStores } from "@/entities/location";
import { COMPARE_LATER } from "../model/competitor-form";

const OUR_STORES_PAGE_SIZE = 100;

interface OurStoreSelectProps {
  regionId: string;
  value: string;
  onChange: (id: string) => void;
  error?: string;
}

/** «Наш магазин для сравнения» базара: действующие магазины выбранного региона или «Пока не сравнивать». */
export function OurStoreSelect({ regionId, value, onChange, error }: OurStoreSelectProps) {
  const { t } = useTranslation();
  const hasRegion = regionId !== NONE;
  const ours = useOurStores(
    { region_id: regionId, status: "active", page_size: OUR_STORES_PAGE_SIZE },
    hasRegion,
  );
  const options: SelectOption[] = [
    ...(hasRegion ? (ours.data?.items ?? []) : []).map((item) => ({
      value: item.id,
      label: `${item.name} · ${item.code}`,
    })),
    { value: COMPARE_LATER, label: t("competitors.our_store_later") },
  ];
  return (
    <div className="flex flex-col gap-2">
      <span className="text-label text-text-secondary">{t("competitors.f_our_store")}</span>
      <ResponsiveSelect
        title={t("competitors.f_our_store")}
        searchable
        placeholder={hasRegion ? t("competitors.pick_our_store") : t("competitors.pick_city_first")}
        options={options}
        value={value}
        disabled={!hasRegion}
        invalid={error !== undefined}
        onValueChange={onChange}
      />
      {error ? <span className="text-label text-brand-red">{error}</span> : null}
    </div>
  );
}
