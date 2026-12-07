import { useState } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button, ChoiceGroup, ResponsiveDatePicker, type ChoiceOption } from "@pm/ui";
import { promoTypeName, usePromoTypes } from "@/entities/promo-type";
import { useLocale } from "@/shared/i18n/use-locale";
import { parseIsoDate, toIsoDate } from "../model/date-input";
import { toAmount } from "../model/price-input";
import type { RowEditor } from "../model/use-row-editor";
import { PriceInputField } from "./price-input-field";

/** Значение «без механики» в списке (у API — `type_id: null`). */
const NO_MECHANIC = "none";
const PERCENT = 100;

/** Скидка с ценника, %: (1 − полка / регулярная) × 100. */
function discountPercent(shelf: number | null, regular: number | null): number {
  return shelf === null || regular === null ? 0 : Math.round((1 - shelf / regular) * PERCENT);
}

export interface PromoFieldsProps {
  editor: RowEditor;
}

/**
 * Промо с ценника (макет CardPromo, WA-4.03): открывается само, когда цена на полке ниже регулярной
 * или механика уже выбрана, иначе — по кнопке «Акция на ценнике». Механика — из типов промо,
 * скидка считается сама, «Акция до» — календарь (на телефоне шторка), цена по карте — если механика
 * её просит (Q-44).
 */
export function PromoFields({ editor }: PromoFieldsProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { form } = editor;
  const types = usePromoTypes();
  const [opened, setOpened] = useState(false);
  const shelf = toAmount(form.watch("shelfPrice"));
  const regular = toAmount(form.watch("regularPrice"));
  const typeId = form.watch("promoTypeId");
  const byPrices = shelf !== null && regular !== null && shelf < regular;
  const selected = types.data?.find((type) => type.id === typeId);

  if (!byPrices && typeId === "" && !opened) {
    return editor.readOnly ? null : (
      <Button variant="link" className="self-start" onClick={() => setOpened(true)}>
        {t("app.card.promo_open")}
      </Button>
    );
  }

  const options: ChoiceOption[] = [
    { value: NO_MECHANIC, label: t("app.card.promo_none") },
    ...(types.data ?? []).map((type) => ({ value: type.id, label: promoTypeName(type, locale) })),
  ];

  return (
    <div className="flex flex-col gap-2">
      <span className="text-label text-text-secondary">{t("promo.mech")}</span>
      <Controller
        control={form.control}
        name="promoTypeId"
        render={({ field }) => (
          <ChoiceGroup
            aria-label={t("promo.mech")}
            options={options}
            value={field.value === "" ? NO_MECHANIC : field.value}
            disabled={editor.readOnly}
            onValueChange={(next) => {
              field.onChange(next === NO_MECHANIC ? "" : next);
              editor.flush();
            }}
          />
        )}
      />
      {byPrices ? (
        <span className="text-label text-sku-promo-fg tnum">
          {t("app.card.promo_discount", { percent: discountPercent(shelf, regular) })}
        </span>
      ) : null}
      {selected?.input_fields.includes("card_price") ? (
        <PriceInputField editor={editor} name="cardPrice" label={t("promo.m_card")} />
      ) : null}
      <Controller
        control={form.control}
        name="promoUntil"
        render={({ field }) => (
          <div className="flex flex-col gap-1">
            <span className="text-label text-text-secondary">{t("app.card.promo_until")}</span>
            <ResponsiveDatePicker
              locale={locale}
              title={t("app.card.promo_until")}
              placeholder={t("app.card.promo_until_placeholder")}
              value={parseIsoDate(field.value)}
              disabled={editor.readOnly}
              onChange={(date) => {
                field.onChange(date ? toIsoDate(date) : "");
                editor.flush();
              }}
            />
            <span className="text-label text-text-secondary">{t("app.card.promo_until_hint")}</span>
          </div>
        )}
      />
    </div>
  );
}
