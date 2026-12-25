import { ResponsiveSelect, Segment, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { OPERATOR_ACCESS_VALUES, type OperatorAccess } from "@/shared/api";
import { FilterBar, SearchField, type FilterChip } from "@/shared/ui";
import {
  FILTER_ANY,
  OPERATOR_TABS,
  type OperatorFilterValues,
  type OperatorTab,
} from "../model/use-operator-filters";

interface OperatorFiltersProps {
  values: OperatorFilterValues;
  onChange: (patch: Partial<OperatorFilterValues>) => void;
  onReset: () => void;
}

function isAccess(value: string): value is OperatorAccess {
  return OPERATOR_ACCESS_VALUES.some((access) => access === value);
}

/**
 * На виду — вкладки по статусу и поиск по ФИО и телефону; «Доступ» — в «Фильтрах», выбранное видно меткой.
 * Регион задаётся переключателем в шапке.
 */
export function OperatorFilters({ values, onChange, onReset }: OperatorFiltersProps) {
  const { t } = useTranslation();
  const tabOptions = OPERATOR_TABS.map((tab) => ({ value: tab, label: t(`operators.tab_${tab}`) }));
  const accessOptions: SelectOption[] = [
    { value: FILTER_ANY, label: t("operators.all_access") },
    ...OPERATOR_ACCESS_VALUES.map((access) => ({
      value: access,
      label: t(`operator_access.${access}`),
    })),
  ];
  const chips: FilterChip[] =
    values.access === FILTER_ANY
      ? []
      : [
          {
            id: "access",
            label: t(`operator_access.${values.access}`),
            onRemove: () => onChange({ access: FILTER_ANY }),
          },
        ];
  return (
    <div className="flex flex-col gap-3">
      <Segment<OperatorTab>
        aria-label={t("operators.tabs")}
        options={tabOptions}
        value={values.tab}
        onValueChange={(tab) => onChange({ tab })}
        className="self-start"
      />
      <FilterBar
        chips={chips}
        onReset={onReset}
        filters={
          <ResponsiveSelect
            title={t("operators.filter_access")}
            placeholder={t("operators.all_access")}
            options={accessOptions}
            value={values.access}
            onValueChange={(next) => onChange({ access: isAccess(next) ? next : FILTER_ANY })}
          />
        }
      >
        <SearchField
          value={values.q}
          onChange={(q) => onChange({ q })}
          label={t("operators.search_label")}
          placeholder={t("operators.search_placeholder")}
        />
      </FilterBar>
    </div>
  );
}
