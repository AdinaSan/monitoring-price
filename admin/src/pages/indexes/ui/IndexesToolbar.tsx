import { ResponsiveSelect, Segment, Switch, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { IndexLabels } from "@/entities/price-index";
import { RecalculatePiButton } from "@/features/recalculate-pi";
import { WEEK_LATEST, weekValue } from "../model/index-params";
import type { IndexPageState } from "../model/use-index-page";

type Mode = "official" | "draft";

interface IndexesToolbarProps {
  page: IndexPageState;
  labels: IndexLabels;
}

/** Выбор недели и корзины, «Официальный / Черновик», «Только точные совпадения» и «Пересчитать». */
export function IndexesToolbar({ page, labels }: IndexesToolbarProps) {
  const { t } = useTranslation();
  const { params, update, weeks, basketIds, basketId, wave, indexes } = page;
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
      <Segment
        aria-label={t("indexes.mode_title")}
        layout="block"
        className="md:inline-flex"
        options={modes}
        value={params.draft ? "draft" : "official"}
        onValueChange={(mode) => update({ draft: mode === "draft" })}
      />
      <label className="flex min-h-tap items-center gap-2 text-body">
        <Switch checked={params.exact} onCheckedChange={(exact) => update({ exact })} />
        {t("indexes.exact_only")}
      </label>
      {wave?.source === "collected" ? (
        <div className="md:ml-auto">
          <RecalculatePiButton
            waveId={wave.id}
            waveLabel={t("indexes.wave_label", {
              basket: labels.basket(wave.basket_id),
              number: wave.number,
            })}
            formulaVersion={indexes.data?.formula_version ?? null}
          />
        </div>
      ) : null}
    </div>
  );
}
