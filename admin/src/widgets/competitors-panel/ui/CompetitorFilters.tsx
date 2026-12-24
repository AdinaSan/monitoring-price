import {
  appIcons,
  Button,
  Icon,
  ResponsiveDialog,
  ResponsiveSelect,
  type SelectOption,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NONE, useRegionsAdmin } from "@/entities/location";
import { regionSelectOption } from "@/entities/region";
import { CHAIN_KINDS, type LocationStatus } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { SearchField } from "@/shared/ui";
import {
  ANY,
  hiddenFiltersCount,
  PAIR_FILTERS,
  type CompetitorFilterValues,
} from "../model/use-competitor-filters";

const STATUSES: readonly LocationStatus[] = ["active", "all", "archived"];
const PAIR_LABEL = {
  any: "locations.pair_any",
  true: "locations.pair_yes",
  false: "locations.pair_no",
} as const;

interface CompetitorFiltersProps {
  values: CompetitorFilterValues;
  onChange: (patch: Partial<CompetitorFilterValues>) => void;
}

/** Поиск и регион всегда на виду; вид, пара и архив — за кнопкой «Фильтры» (окно, на телефоне шторка). */
export function CompetitorFilters({ values, onChange }: CompetitorFiltersProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const regions = useRegionsAdmin("active");
  const hidden = hiddenFiltersCount(values);
  const regionOptions: SelectOption[] = [
    { value: NONE, label: t("competitors.region_any") },
    ...(regions.data ?? []).map((region) => regionSelectOption(region, locale)),
  ];
  const kinds: SelectOption[] = [
    { value: ANY, label: t("locations.kind_any") },
    ...CHAIN_KINDS.map((kind) => ({ value: kind, label: t(`locations.kind_${kind}`) })),
  ];
  const pairs: SelectOption[] = PAIR_FILTERS.map((value) => ({
    value,
    label: t(PAIR_LABEL[value]),
  }));
  const statuses: SelectOption[] = STATUSES.map((value) => ({
    value,
    label: t(`settings_common.archive_${value}`),
  }));

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_16rem_auto]">
      <div className="sm:col-span-2 lg:col-span-1">
        <SearchField
          value={values.q}
          onChange={(q) => onChange({ q })}
          label={t("competitors.search")}
          placeholder={t("competitors.search")}
        />
      </div>
      <ResponsiveSelect
        title={t("competitors.region_label")}
        searchable
        placeholder={t("competitors.region_any")}
        options={regionOptions}
        value={values.regionId}
        onValueChange={(regionId) => onChange({ regionId })}
      />
      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title={t("competitors.filters")}
        closeLabel={t("header.close")}
        trigger={
          <Button variant="secondary">
            <Icon icon={appIcons.filter} />
            {hidden > 0
              ? t("competitors.filters_active", { count: hidden })
              : t("competitors.filters")}
          </Button>
        }
        footer={
          <>
            <Button onClick={() => setOpen(false)}>{t("competitors.filters_done")}</Button>
            <Button
              variant="secondary"
              disabled={hidden === 0}
              onClick={() => onChange({ kind: ANY, pair: ANY, status: "active" })}
            >
              {t("settings_common.reset_filters")}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <LabeledSelect
            label={t("locations.f_kind")}
            options={kinds}
            value={values.kind}
            onChange={(next) => onChange({ kind: CHAIN_KINDS.find((k) => k === next) ?? ANY })}
          />
          <LabeledSelect
            label={t("locations.filter_pair")}
            options={pairs}
            value={values.pair}
            onChange={(next) => onChange({ pair: PAIR_FILTERS.find((p) => p === next) ?? ANY })}
          />
          <LabeledSelect
            label={t("locations.filter_status")}
            options={statuses}
            value={values.status}
            onChange={(next) => onChange({ status: STATUSES.find((s) => s === next) ?? "active" })}
          />
        </div>
      </ResponsiveDialog>
    </div>
  );
}

interface LabeledSelectProps {
  label: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
}

function LabeledSelect({ label, options, value, onChange }: LabeledSelectProps) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-label text-text-secondary">{label}</span>
      <ResponsiveSelect
        title={label}
        placeholder={label}
        options={options}
        value={value}
        onValueChange={onChange}
      />
    </div>
  );
}
