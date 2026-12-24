import { Banner, toast } from "@pm/ui";
import { useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { DateField, useUpdateWave } from "@/entities/basket";
import { COLLECTION_DAYS_MAX, describeError, type Wave } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { lastCollectionMoment, shortDate, wavePeriod } from "@/shared/lib/format-values";
import { addDays, dayOfInstant, todayInTashkent } from "@/shared/lib/iso-date";
import { FormDialog } from "@/shared/ui";

const FORM_ID = "wave-end-form";

/** Новый последний день сбора идущей волны: продлить или закончить раньше; операторы увидят новый срок. */
export function WaveEndDialog({ wave, onClose }: { wave: Wave; onClose: () => void }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const update = useUpdateWave();
  const start = dayOfInstant(wave.starts_at);
  const [endDate, setEndDate] = useState(() => dayOfInstant(lastCollectionMoment(wave.ends_at)));
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await update.mutateAsync({ id: wave.id, body: { end_date: endDate } });
      toast.success(t("baskets.wave_end_saved", { date: shortDate(endDate, locale) }));
      onClose();
    } catch (failure) {
      setError(describeError(failure, locale));
    }
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("baskets.wave_end_title", {
        period: wavePeriod(wave.starts_at, wave.ends_at, locale),
      })}
      formId={FORM_ID}
      submitLabel={t("settings_common.save")}
      pending={update.isPending}
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {error ? <Banner variant="error">{error}</Banner> : null}
        <p className="text-body text-text-secondary">
          {t("baskets.wave_end_text", { date: shortDate(start, locale) })}
        </p>
        <DateField
          label={t("baskets.f_end")}
          placeholder={t("baskets.pick_date")}
          hint={t("baskets.f_end_hint")}
          value={endDate}
          onChange={setEndDate}
          min={todayInTashkent()}
          max={addDays(start, COLLECTION_DAYS_MAX - 1)}
        />
      </form>
    </FormDialog>
  );
}
