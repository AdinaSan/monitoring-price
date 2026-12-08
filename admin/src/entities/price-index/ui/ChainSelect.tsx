import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { IndexLabels } from "../model/use-index-labels";

/** «Все конкуренты» в выборе сети. */
export const ALL_CHAINS = "all";

interface ChainSelectProps {
  chainIds: readonly string[];
  value: string;
  onChange: (value: string) => void;
  labels: IndexLabels;
  className?: string;
}

/** Выбор конкурента для тренда и вклада SKU: «Все конкуренты» или одна сеть. */
export function ChainSelect({ chainIds, value, onChange, labels, className }: ChainSelectProps) {
  const { t } = useTranslation();
  const options: SelectOption[] = [
    { value: ALL_CHAINS, label: t("indexes.all_chains") },
    ...chainIds.map((id) => ({ value: id, label: labels.chain(id) })),
  ];
  return (
    <ResponsiveSelect
      className={className ?? "w-full sm:w-56"}
      title={t("indexes.chain_title")}
      searchable
      placeholder={t("indexes.all_chains")}
      options={options}
      value={value}
      onValueChange={onChange}
    />
  );
}
