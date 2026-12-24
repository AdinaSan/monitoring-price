import { formatDateRange } from "@pm/i18n";
import { Banner, Segment, useIsMobile } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { WaveDateRange, waveDatesErrors, waveLength } from "@/entities/basket";
import { type Frequency } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { shortDate } from "@/shared/lib/format-values";
import { isoWeekNumber } from "@/shared/lib/iso-date";
import type { Wizard } from "../model/use-wizard";

/** «Запускаю вручную» — это один сбор без повтора: следующий назначают на странице корзины. */
const REPEATS = ["week", "two_weeks", "month", "once"] as const satisfies readonly Frequency[];

/** Что получится из дат: длина сбора, когда придут задания, как сбор будет называться. */
function DatesNote({ wizard }: { wizard: Wizard }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { start, end } = wizard.state.dates;
  const length = waveLength({ start, end }) ?? 0;
  return (
    <Banner>
      <p>
        {length === 1
          ? t("basket_wizard.when_one_day")
          : t("basket_wizard.when_length", { count: length })}{" "}
        {t("basket_wizard.when_tasks", { date: shortDate(start, locale) })}
      </p>
      <p>
        {t("basket_wizard.when_name", {
          name: wizard.state.name.trim() || t("basket_wizard.new_title"),
          dates: formatDateRange(start, end, locale),
          week: isoWeekNumber(start),
        })}
      </p>
    </Banner>
  );
}

/** «Когда»: даты первого сбора и повтор; у разовой корзины повтора нет. */
export function StepWhen({ wizard }: { wizard: Wizard }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const { state, update, tried } = wizard;
  const { dates } = state;
  const complete = dates.start !== "" && dates.end !== "";
  const errors = waveDatesErrors(dates, t);
  const valid = Object.keys(errors).length === 0;
  return (
    <>
      <WaveDateRange
        value={dates}
        onChange={(next) => update({ ...state, dates: next })}
        errors={tried.has("when") || complete ? errors : undefined}
      />
      {state.kind === "regular" ? (
        <div className="flex flex-col items-start gap-2">
          <span className="text-label text-text-secondary">{t("basket_wizard.repeat_label")}</span>
          <Segment<Frequency>
            aria-label={t("basket_wizard.repeat_label")}
            layout={isMobile ? "grid" : "inline"}
            value={dates.repeat}
            onValueChange={(repeat) => update({ ...state, dates: { ...dates, repeat } })}
            options={REPEATS.map((repeat) => ({
              value: repeat,
              label: t(`basket_wizard.repeat_${repeat}`),
            }))}
          />
        </div>
      ) : null}
      {valid ? (
        <DatesNote wizard={wizard} />
      ) : (
        <p className="text-label text-text-secondary">{t("basket_wizard.when_hint")}</p>
      )}
    </>
  );
}
