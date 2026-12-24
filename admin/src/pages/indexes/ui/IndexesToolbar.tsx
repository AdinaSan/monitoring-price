import { ChoiceCheckbox, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useWeekLabel, WEEK_LATEST, weekValue } from "@/entities/dashboard";
import type { IndexLabels } from "@/entities/price-index";
import { useLocale } from "@/shared/i18n";
import { FilterBar, type FilterChip } from "@/shared/ui";
import { shownCollectionLabel } from "../model/shown-collection";
import type { IndexPageState } from "../model/use-index-page";

interface IndexesToolbarProps {
  page: IndexPageState;
  labels: IndexLabels;
}

/** Неделя и корзина на виду; «Черновик» и «Только точные совпадения» — в «Фильтрах», включённые видны метками. */
export function IndexesToolbar({ page, labels }: IndexesToolbarProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const weekLabel = useWeekLabel();
  const { params, update, weeks, basketIds, basketId } = page;
  const shownCollection = shownCollectionLabel(page, labels, locale);
  const weekOptions: SelectOption[] = [
    { value: WEEK_LATEST, label: t("indexes.week_latest") },
    ...weeks.weeks.map((week) => ({
      value: weekValue(week),
      label: weekLabel(week),
    })),
  ];
  const basketOptions: SelectOption[] = basketIds.map((id) => ({
    value: id,
    label: labels.basket(id),
  }));
  const chips: FilterChip[] = [
    ...(params.draft
      ? [
          {
            id: "draft",
            label: t("indexes.only_draft"),
            onRemove: () => update({ draft: false }),
          },
        ]
      : []),
    ...(params.exact
      ? [
          {
            id: "exact",
            label: t("indexes.exact_only"),
            onRemove: () => update({ exact: false }),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-3">
      <FilterBar
        chips={chips}
        onReset={() => update({ draft: false, exact: false })}
        filters={
          <>
            <ChoiceCheckbox
              label={t("indexes.only_draft")}
              meta={t("indexes.only_draft_hint")}
              checked={params.draft}
              onCheckedChange={(checked) => update({ draft: checked === true })}
            />
            <ChoiceCheckbox
              label={t("indexes.exact_only")}
              meta={t("indexes.exact_hint")}
              checked={params.exact}
              onCheckedChange={(checked) => update({ exact: checked === true })}
            />
          </>
        }
      >
        <div className="flex flex-col gap-3 md:flex-row">
          <ResponsiveSelect
            className="w-full md:w-72"
            title={t("indexes.week_title")}
            placeholder={t("indexes.week_latest")}
            options={weekOptions}
            value={params.week}
            onValueChange={(week) => update({ week })}
          />
          {basketOptions.length > 0 && basketId ? (
            <ResponsiveSelect
              className="w-full md:w-72"
              title={t("indexes.basket_title")}
              searchable
              placeholder={t("indexes.basket_title")}
              options={basketOptions}
              value={basketId}
              onValueChange={(basket) => update({ basket })}
            />
          ) : null}
        </div>
      </FilterBar>
      {shownCollection ? (
        <p className="text-label text-text-secondary">
          {t("indexes.shown_collection", { collection: shownCollection })}
        </p>
      ) : null}
    </div>
  );
}
