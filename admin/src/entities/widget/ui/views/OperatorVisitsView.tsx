import { formatDuration, formatNumber } from "@pm/i18n";
import { GroupList, GroupListItem } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { CompetitorLink } from "@/entities/link";
import type { OperatorVisitsWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { localizedName } from "../../model/labels";
import { ratioOf } from "../parts/chart-style";
import { HBarList } from "../parts/HBarList";
import { ScrollList } from "../parts/ScrollList";

const SECONDS_PER_MINUTE = 60;

/** «Где собирали»: визиты операторов по маркетам (самые посещаемые) и итог по регионам. */
export function OperatorVisitsView({ data }: { data: OperatorVisitsWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const visits = data.stores.map((item) => item.visits);
  const time = (minutes: number) => formatDuration(minutes * SECONDS_PER_MINUTE, locale);

  return (
    <div className="flex grow flex-col gap-4">
      <span className="text-kpi tnum">
        {t("widgets.view.visits_total", { count: formatNumber(data.total_visits, locale) })}
      </span>
      <ScrollList label={t("widgets.operator_visits.title")}>
        <HBarList
          label={t("widgets.operator_visits.title")}
          items={data.stores.map((item) => ({
            key: item.store.id,
            label: (
              <>
                {item.chain.name} · <CompetitorLink name={item.store.name} />
              </>
            ),
            title: `${item.chain.name} · ${item.store.name}`,
            meta: t("widgets.view.visit_line", {
              operators: item.operators,
              time: time(item.minutes),
            }),
            value: formatNumber(item.visits, locale),
            ratio: ratioOf(item.visits, visits),
            tone: "chart2",
          }))}
        />
        {data.regions.length > 1 ? (
          <GroupList aria-label={t("widgets.filter.region_id")}>
            {data.regions.map((item) => (
              <GroupListItem
                key={item.region.id}
                title={localizedName(item.region, locale)}
                meta={`${t("widgets.view.stores", { count: item.stores })} · ${time(item.minutes)}`}
                value={formatNumber(item.visits, locale)}
              />
            ))}
          </GroupList>
        ) : null}
      </ScrollList>
    </div>
  );
}
