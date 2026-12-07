import { Input, Switch } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { SystemParameter } from "@/shared/api";

interface ParameterControlProps {
  parameter: SystemParameter;
  text: string;
  label: string;
  describedBy: string;
  invalid: boolean;
  disabled: boolean;
  onChange: (text: string) => void;
}

/** Поле значения по типу параметра: число, переключатель, время ЧЧ:ММ, строка (почта / телефон — свой тип ввода). */
export function ParameterControl({
  parameter,
  text,
  label,
  describedBy,
  invalid,
  disabled,
  onChange,
}: ParameterControlProps) {
  const { t } = useTranslation();
  if (parameter.value_type === "boolean") {
    return (
      <Switch
        aria-label={label}
        checked={text === "true"}
        disabled={disabled}
        onCheckedChange={(checked) => onChange(String(checked))}
      />
    );
  }
  const common = {
    "aria-label": label,
    "aria-describedby": describedBy,
    "aria-invalid": invalid || undefined,
    disabled,
    value: text,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
    autoComplete: "off",
  } as const;
  if (parameter.value_type === "time_of_day") {
    return <Input {...common} type="time" step={60} />;
  }
  if (parameter.value_type === "string") {
    const type =
      parameter.format === "email" ? "email" : parameter.format === "phone" ? "tel" : "text";
    return <Input {...common} type={type} placeholder={t("params.empty_from_account")} />;
  }
  return (
    <Input {...common} inputMode={parameter.value_type === "decimal" ? "decimal" : "numeric"} />
  );
}
