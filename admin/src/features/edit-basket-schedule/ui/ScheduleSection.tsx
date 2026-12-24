import {
  Banner,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Switch,
  toast,
} from "@pm/ui";
import { useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  datesOf,
  datesToRequest,
  isWeekdaySchedule,
  scheduleToRequest,
  useSaveSchedule,
  waveDatesErrors,
  WaveDatesFields,
  weekdayKey,
  type WaveDatesErrors,
} from "@/entities/basket";
import { describeError, type Basket, type PutBasketScheduleRequest } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { NextWavePreview } from "./NextWavePreview";

/** Разовая корзина не повторяется. */
const ONCE = ["once"] as const;

interface ScheduleSectionProps {
  basket: Basket;
  /** Запись доступна: суперадмин и корзина не в архиве. */
  canEdit: boolean;
}

/**
 * Сроки волн: начало, окончание, повтор, выключатель и ближайшая волна. Старое расписание «по дню недели»
 * показано словами и работает дальше; выбор даты начала переводит корзину на даты.
 */
export function ScheduleSection({ basket, canEdit }: ScheduleSectionProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { schedule } = basket;
  const save = useSaveSchedule(basket.id);
  const [dates, setDates] = useState(() => datesOf(schedule));
  const [active, setActive] = useState(schedule?.is_active ?? true);
  const [errors, setErrors] = useState<WaveDatesErrors>({});
  const [rootError, setRootError] = useState<string | null>(null);
  const byWeekday = isWeekdaySchedule(schedule);

  /** У старого расписания без новых дат меняется только выключатель. */
  const request = (): PutBasketScheduleRequest | null => {
    if (byWeekday && dates.start === "" && dates.repeat === schedule.frequency) {
      return scheduleToRequest(schedule, active);
    }
    const found = waveDatesErrors(dates, t);
    setErrors(found);
    return Object.keys(found).length > 0 ? null : datesToRequest(dates, active);
  };

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    setRootError(null);
    const body = request();
    if (!body) return;
    try {
      await save.mutateAsync(body);
      toast.success(t("baskets.saved"));
    } catch (error) {
      setRootError(describeError(error, locale));
    }
  };

  return (
    <Card aria-label={t("baskets.schedule_title")}>
      <CardHeader>
        <CardTitle>{t("baskets.schedule_title")}</CardTitle>
        <CardDescription>{t("baskets.schedule_lead")}</CardDescription>
      </CardHeader>
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        {byWeekday ? (
          <Banner variant="info" title={t("baskets.weekday_title")}>
            {t("baskets.weekday_text", {
              repeat: t(`baskets.freq_${schedule.frequency}`),
              weekday: t(weekdayKey(schedule.start_weekday)).toLowerCase(),
              count: schedule.collection_days,
            })}
          </Banner>
        ) : null}
        <WaveDatesFields
          value={dates}
          onChange={(next) => {
            setDates(next);
            setErrors({});
          }}
          errors={errors}
          disabled={!canEdit}
          repeats={basket.kind === "once" ? ONCE : undefined}
        />
        <label className="flex min-h-tap items-center justify-between gap-3">
          <span className="flex flex-col">
            <span className="text-body-strong">{t("baskets.f_active")}</span>
            <span className="text-label text-text-secondary">{t("baskets.f_active_hint")}</span>
          </span>
          <Switch checked={active} disabled={!canEdit} onCheckedChange={setActive} />
        </label>
        <p className="text-label text-text-secondary">{t("baskets.schedule_note")}</p>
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
