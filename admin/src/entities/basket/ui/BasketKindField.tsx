import { Segment } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { BasketKind } from "@/shared/api";

const KINDS: readonly BasketKind[] = ["regular", "once"];

interface BasketKindFieldProps {
  value: BasketKind;
  onChange: (value: BasketKind) => void;
}

/** Тип корзины с пояснением: «Регулярная» собирается постоянно, «Разовая» — один раз. */
export function BasketKindField({ value, onChange }: BasketKindFieldProps) {
  const { t } = useTranslation();
  const label = t("basket_wizard.kind_label");
  return (
    <div className="flex flex-col items-start gap-2">
      <span className="text-label text-text-secondary">{label}</span>
      <Segment<BasketKind>
        aria-label={label}
        value={value}
        onValueChange={onChange}
        options={KINDS.map((kind) => ({ value: kind, label: t(`basket_wizard.kind_${kind}`) }))}
      />
      <p className="text-body text-text-secondary">{t(`basket_wizard.kind_${value}_hint`)}</p>
    </div>
  );
}
