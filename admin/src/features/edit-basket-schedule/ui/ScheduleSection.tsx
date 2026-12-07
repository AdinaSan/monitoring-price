import { zodResolver } from "@hookform/resolvers/zod";
import {
  Banner,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  ResponsiveSelect,
  Segment,
  Switch,
  toast,
} from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { COLLECTION_PARAMETER, useSaveSchedule, weekdayKey } from "@/entities/basket";
import { useParameters } from "@/entities/system-setting";
import { describeError, FREQUENCIES, ISO_WEEKDAYS, type Basket } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import {
  scheduleSchema,
  scheduleToValues,
  valuesToRequest,
  type ScheduleFormValues,
} from "../model/schedule-schema";
import { NextWavePreview } from "./NextWavePreview";

interface ScheduleSectionProps {
  basket: Basket;
  /** Запись доступна: суперадмин и корзина не в архиве. */
  canEdit: boolean;
}

/** Расписание волн: частота, день старта, срок сбора (с подсказкой по умолчанию), переключатель и предпросмотр следующей волны. */
export function ScheduleSection({ basket, canEdit }: ScheduleSectionProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const schema = useMemo(() => scheduleSchema(t), [t]);
  const save = useSaveSchedule(basket.id);
  const parameters = useParameters();
  const [rootError, setRootError] = useState<string | null>(null);
  const { register, control, handleSubmit, formState } = useForm<ScheduleFormValues>({
    resolver: zodResolver(schema),
    defaultValues: scheduleToValues(basket),
  });
  const frequency = useWatch({ control, name: "frequency" });
  const defaultDays = parameters.data?.find((item) => item.key === COLLECTION_PARAMETER[frequency]);
  const hintDays =
    basket.schedule?.frequency === frequency
      ? basket.schedule.collection_days_default
      : Number(defaultDays?.value ?? 0);

  const submit = handleSubmit(async (values) => {
    setRootError(null);
    try {
      await save.mutateAsync(valuesToRequest(values));
      toast.success(t("baskets.saved"));
    } catch (error) {
      setRootError(describeError(error, locale));
    }
  });

  return (
    <Card aria-label={t("baskets.schedule_title")}>
      <CardHeader>
        <CardTitle>{t("baskets.schedule_title")}</CardTitle>
        <CardDescription>{t("baskets.schedule_lead")}</CardDescription>
      </CardHeader>
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <div className="flex flex-col gap-2">
          <span className="text-label text-text-secondary">{t("baskets.f_frequency")}</span>
          <Controller
            control={control}
            name="frequency"
            render={({ field }) => (
              <Segment
                aria-label={t("baskets.f_frequency")}
                layout="block"
                disabled={!canEdit}
                value={field.value}
                onValueChange={field.onChange}
                options={FREQUENCIES.map((value) => ({
                  value,
                  label: t(`baskets.freq_${value}`),
                }))}
              />
            )}
          />
          <span className="text-label text-text-secondary">
            {t(`baskets.freq_hint_${frequency}`)}
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className="text-label text-text-secondary">{t("baskets.f_weekday")}</span>
            <Controller
              control={control}
              name="weekday"
              render={({ field }) => (
                <ResponsiveSelect
                  title={t("baskets.f_weekday")}
                  placeholder={t("baskets.f_weekday")}
                  disabled={!canEdit}
                  value={field.value}
                  onValueChange={field.onChange}
                  options={ISO_WEEKDAYS.map((day) => ({
                    value: String(day),
                    label: t(weekdayKey(day)),
                  }))}
                />
              )}
            />
          </div>
          <Field
            label={t("baskets.f_days")}
            hint={t("baskets.days_hint", { count: hintDays })}
            error={formState.errors.days?.message}
            disabled={!canEdit}
          >
            <Input inputMode="numeric" autoComplete="off" {...register("days")} />
          </Field>
        </div>
        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <label className="flex min-h-tap items-center justify-between gap-3">
              <span className="flex flex-col">
                <span className="text-body-strong">{t("baskets.f_active")}</span>
                <span className="text-label text-text-secondary">{t("baskets.f_active_hint")}</span>
              </span>
              <Switch checked={field.value} disabled={!canEdit} onCheckedChange={field.onChange} />
            </label>
          )}
        />
        <p className="text-label text-text-secondary">{t("baskets.rule_next_wave")}</p>
        {canEdit ? (
          <Button type="submit" loading={save.isPending} className="self-start">
            {t("baskets.schedule_save")}
          </Button>
        ) : null}
      </form>
      <NextWavePreview basketId={basket.id} />
    </Card>
  );
}
