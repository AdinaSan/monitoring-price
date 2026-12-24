import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Field, Input } from "@pm/ui";
import { formatDateText, maskDateText, parseDateText } from "../model/date-text";

/** «ДД.ММ.ГГГГ». */
const DATE_TEXT_LENGTH = 10;

export interface PromoUntilFieldProps {
  /** Дата для API («2026-12-31») или пусто. */
  value: string;
  disabled: boolean;
  /** Новая дата или пусто; вызывается при уходе из поля, если введена настоящая дата. */
  onCommit: (iso: string) => void;
}

/**
 * «Акция до» ручным вводом: цифровая клавиатура, точки ставятся сами, год можно не писать.
 * Календарь убран: в Telegram на телефоне дата в нём не выбиралась.
 */
export function PromoUntilField({ value, disabled, onCommit }: PromoUntilFieldProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(() => formatDateText(value));
  const [invalid, setInvalid] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <Field
        label={t("app.card.promo_until")}
        error={invalid ? t("app.card.errors.promo_until_invalid") : undefined}
        disabled={disabled}
      >
        <Input
          inputMode="numeric"
          enterKeyHint="done"
          autoComplete="off"
          placeholder={t("app.card.promo_until_placeholder")}
          maxLength={DATE_TEXT_LENGTH}
          value={text}
          onChange={(event) => {
            setInvalid(false);
            setText(maskDateText(event.target.value));
          }}
          onBlur={() => {
            const iso = parseDateText(text, new Date());
            if (iso === null) {
              setInvalid(true);
              return;
            }
            setText(formatDateText(iso));
            if (iso !== value) onCommit(iso);
          }}
        />
      </Field>
      <span className="text-label text-text-secondary">{t("app.card.promo_until_hint")}</span>
    </div>
  );
}
