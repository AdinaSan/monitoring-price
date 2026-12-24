import { Field, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useBasketOwners } from "../api/use-baskets";

/** Значение «без ответственного» в списке: `ResponsiveSelect` работает со строками. */
const NO_OWNER = "none";

interface BasketOwnerFieldProps {
  label: string;
  /** Id сотрудника; пусто — без ответственного. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/** Ответственный за корзину: действующий сотрудник офиса или никто. */
export function BasketOwnerField({ label, value, onChange, error }: BasketOwnerFieldProps) {
  const { t } = useTranslation();
  const owners = useBasketOwners(true);
  const options = useMemo<SelectOption[]>(
    () => [
      { value: NO_OWNER, label: t("baskets.owner_none") },
      ...(owners.data ?? []).map((owner) => ({
        value: owner.id,
        label:
          owner.role === "operator"
            ? owner.full_name
            : `${owner.full_name} · ${t(`roles.${owner.role}`)}`,
      })),
    ],
    [owners.data, t],
  );
  return (
    <Field
      label={label}
      hint={owners.error ? t("baskets.owner_load_error") : t("baskets.f_owner_hint")}
      error={error}
    >
      <ResponsiveSelect
        title={label}
        searchable
        placeholder={t("baskets.owner_none")}
        options={options}
        value={value === "" ? NO_OWNER : value}
        onValueChange={(next) => onChange(next === NO_OWNER ? "" : next)}
      />
    </Field>
  );
}
