import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useChains } from "@/entities/location";
import { regionSelectOption, useRegions } from "@/entities/region";
import { useLocale } from "@/shared/i18n";

export const ANY = "any";
const CHAIN_LIMIT = 100;

interface ChainRegionSelectsProps {
  chainId: string;
  regionId: string;
  onChain: (chainId: string) => void;
  onRegion: (regionId: string) => void;
}

/** Выбор сети и региона (значение `any` — без ограничения): фильтр списка и привязка «по сети / региону». */
export function ChainRegionSelects({
  chainId,
  regionId,
  onChain,
  onRegion,
}: ChainRegionSelectsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const chains = useChains({ status: "active", page_size: CHAIN_LIMIT });
  const regions = useRegions();
  const chainOptions: SelectOption[] = [
    { value: ANY, label: t("baskets.any_chain") },
    ...(chains.data?.items ?? []).map((chain) => ({ value: chain.id, label: chain.name })),
  ];
  const regionOptions: SelectOption[] = [
    { value: ANY, label: t("baskets.any_region") },
    ...(regions.data ?? []).map((region) => regionSelectOption(region, locale)),
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <ResponsiveSelect
        title={t("baskets.stores_filter_chain")}
        searchable
        placeholder={t("baskets.any_chain")}
        options={chainOptions}
        value={chainId}
        onValueChange={onChain}
      />
      <ResponsiveSelect
        title={t("baskets.stores_filter_region")}
        searchable
        placeholder={t("baskets.any_region")}
        options={regionOptions}
        value={regionId}
        onValueChange={onRegion}
      />
    </div>
  );
}
