import { appIcons, Icon, Input, ResponsiveSelect, Segment, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { OPERATOR_ACCESS_VALUES, SEARCH_MAX_LENGTH, type OperatorAccess } from "@/shared/api";
import {
  FILTER_ANY,
  OPERATOR_TABS,
  type OperatorFilterValues,
  type OperatorTab,
} from "../model/use-operator-filters";

interface OperatorFiltersProps {
  values: OperatorFilterValues;
  onChange: (patch: Partial<OperatorFilterValues>) => void;
}

function isAccess(value: string): value is OperatorAccess {
  return OPERATOR_ACCESS_VALUES.some((access) => access === value);
}

/** Вкладки по статусу, поиск по ФИО и телефону и фильтр «Доступ». Регион задаётся переключателем в шапке. */
export function OperatorFilters({ values, onChange }: OperatorFiltersProps) {
  const { t } = useTranslation();
  const tabOptions = OPERATOR_TABS.map((tab) => ({ value: tab, label: t(`operators.tab_${tab}`) }));
  const accessOptions: SelectOption[] = [
    { value: FILTER_ANY, label: t("operators.all_access") },
    ...OPERATOR_ACCESS_VALUES.map((access) => ({
      value: access,
      label: t(`operator_access.${access}`),
    })),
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
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="relative">
          <Icon
            icon={appIcons.search}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-secondary"
          />
          <Input
            type="search"
            aria-label={t("operators.search_label")}
            placeholder={t("operators.search_placeholder")}
            maxLength={SEARCH_MAX_LENGTH}
            value={values.q}
            onChange={(event) => onChange({ q: event.target.value })}
            className="pl-10"
          />
        </div>
        <ResponsiveSelect
          title={t("operators.filter_access")}
          placeholder={t("operators.all_access")}
          options={accessOptions}
          value={values.access}
          onValueChange={(next) => onChange({ access: isAccess(next) ? next : FILTER_ANY })}
        />
      </div>
    </div>
  );
}
