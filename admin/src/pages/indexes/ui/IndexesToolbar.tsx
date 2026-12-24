import { ResponsiveSelect, Segment, Switch, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { IndexLabels } from "@/entities/price-index";
import { RecalculatePiButton } from "@/features/recalculate-pi";
import { useLocale } from "@/shared/i18n";
import { wavePeriod } from "@/shared/lib/format-values";
import { WEEK_LATEST, weekValue } from "../model/index-params";
import { TermHint } from "@/shared/ui";
import type { IndexPageState } from "../model/use-index-page";

type Mode = "official" | "draft";

interface IndexesToolbarProps {
  page: IndexPageState;
  labels: IndexLabels;
}

/** Выбор недели и корзины, «Официальный / Черновик», «Только точные совпадения» и «Пересчитать». */
export function IndexesToolbar({ page, labels }: IndexesToolbarProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { params, update, weeks, basketIds, basketId, wave, indexes, severalCollections } = page;
  /** «KVI · 7–9 дек» — когда за неделю у корзины несколько сборов. */
  const shownCollection =
    severalCollections && wave?.ends_at
      ? `${labels.basketCode(wave.basket_id)} · ${wavePeriod(wave.starts_at, wave.ends_at, locale)}`
      : null;
  const weekOptions: SelectOption[] = [
    { value: WEEK_LATEST, label: t("indexes.week_latest") },
    ...weeks.weeks.map((week) => ({
      value: weekValue(week),
      label: t("indexes.week_option", { number: week.number, year: week.isoYear }),
    })),
  ];
  const basketOptions: SelectOption[] = basketIds.map((id) => ({
    value: id,
    label: labels.basket(id),
  }));
  const modes: { value: Mode; label: string }[] = [
    { value: "official", label: t("indexes.mode_official") },
    { value: "draft", label: t("indexes.mode_draft") },
  ];

  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
      <ResponsiveSelect
        className="w-full md:w-56"
        title={t("indexes.week_title")}
        placeholder={t("indexes.week_latest")}
        options={weekOptions}
        value={params.week}
        onValueChange={(week) => update({ week })}
      />
      {basketOptions.length > 0 && basketId ? (
        <ResponsiveSelect
          className="w-full md:w-56"
          title={t("indexes.basket_title")}
          searchable
          placeholder={t("indexes.basket_title")}
          options={basketOptions}
          value={basketId}
          onValueChange={(basket) => update({ basket })}
        />
      ) : null}
      <div className="flex items-center gap-1">
        <Segment
          aria-label={t("indexes.mode_title")}
          layout="block"
          className="min-w-0 flex-1 md:inline-flex"
          options={modes}
          value={params.draft ? "draft" : "official"}
          onValueChange={(mode) => update({ draft: mode === "draft" })}
        />
        <TermHint term="draft" />
      </div>
      <div className="flex items-center gap-1">
        <label className="flex min-h-tap items-center gap-2 text-body">
          <Switch checked={params.exact} onCheckedChange={(exact) => update({ exact })} />
          {t("indexes.exact_only")}
        </label>
        <TermHint term="exact" />
      </div>
      {wave?.source === "collected" ? (
        <div className="md:ml-auto">
          <RecalculatePiButton
            waveId={wave.id}
            waveLabel={
              shownCollection ??
              t("indexes.wave_label", {
                basket: labels.basket(wave.basket_id),
                number: wave.number,
              })
            }
            formulaVersion={indexes.data?.formula_version ?? null}
          />
        </div>
      ) : null}
      {shownCollection ? (
        <p className="text-label text-text-secondary md:basis-full">
          {t("indexes.shown_collection", { collection: shownCollection })}
        </p>
      ) : null}
    </div>
  );
}
