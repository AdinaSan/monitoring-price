import { Button } from "@pm/ui";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { setName } from "@/entities/basket";
import { OWN_SET, SET_CHOICES, type SetChoice } from "../model/goods";

interface SetChipsProps {
  value: SetChoice | null;
  onChange: (value: SetChoice) => void;
}

/** Набор товаров регулярной корзины: наборы справочника и «Свой набор». */
export function SetChips({ value, onChange }: SetChipsProps) {
  const { t } = useTranslation();
  const labelId = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-label text-text-secondary">
        {t("basket_wizard.set_label")}
      </span>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {SET_CHOICES.map((choice) => (
          <Button
            key={choice}
            variant={choice === value ? "primary" : "secondary"}
            aria-pressed={choice === value}
            onClick={() => onChange(choice)}
          >
            {choice === OWN_SET ? t("basket_wizard.set_own") : setName(choice, t)}
          </Button>
        ))}
      </div>
    </div>
  );
}
