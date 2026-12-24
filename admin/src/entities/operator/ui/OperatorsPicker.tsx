import { ResponsiveMultiSelect } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import { QueryErrorState } from "@/shared/ui";
import { useAssignableOperators } from "../api/use-operators";
import { operatorOption } from "../model/operator-option";

interface OperatorsPickerProps {
  value: readonly string[];
  onChange: (ids: string[]) => void;
  id?: string;
  invalid?: boolean;
}

/** Выбор нескольких операторов с поиском по имени, телефону и региону. */
export function OperatorsPicker({ value, onChange, id, invalid }: OperatorsPickerProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const operators = useAssignableOperators();
  if (operators.error) {
    return <QueryErrorState error={operators.error} onRetry={() => void operators.refetch()} />;
  }
  const options = (operators.data ?? []).map((item) => operatorOption(item, locale, t));
  const empty = operators.data?.length === 0;
  return (
    <ResponsiveMultiSelect
      id={id}
      title={t("baskets.f_operators")}
      placeholder={t(empty ? "baskets.operators_none_exist" : "baskets.operators_placeholder")}
      options={options}
      value={value}
      onValueChange={onChange}
      disabled={operators.isPending || empty}
      invalid={invalid}
    />
  );
}
