import { formatDateRange } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import {
  BasketTerms,
  repeatTerms,
  useBasketCompetitors,
  useBasketRegionStores,
} from "@/entities/basket";
import type { Basket } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { shortList } from "@/shared/lib/short-list";
import { MetaParts } from "@/shared/ui";

/** «Где проверяем»: сколько маркетов, у кого и с какими нашими магазинами сравниваем. */
export function WhereSummary({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const competitors = useBasketCompetitors(basket.id);
  const anchors = useBasketRegionStores(basket.id);
  const names = (competitors.data ?? []).map((item) => item.name);
  const stores = [...new Set((anchors.data ?? []).map((item) => item.our_store.code))];
  if (basket.competitors_count === 0 && basket.stores_count === 0) {
    return <p className="text-body">{t("basket_wizard.where_none")}</p>;
  }
  return (
    <>
      <p className="text-body">
        <MetaParts
          parts={[
            t("basket_wizard.places_count", { count: basket.collectable_stores_count }),
            names.length === 0 ? null : shortList(names, t),
          ]}
        />
      </p>
      {stores.length > 0 ? (
        <p className="text-label text-text-secondary">
          {t("basket_wizard.compare_stores", { stores: stores.join(", ") })}
        </p>
      ) : null}
    </>
  );
}

/** «Кто проверяет»: имена операторов. */
export function WhoSummary({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const names = basket.operators.map((operator) => operator.full_name);
  return (
    <p className="text-body">
      {names.length === 0 ? t("baskets.operators_empty") : shortList(names, t)}
    </p>
  );
}

/** «Когда»: даты первого сбора и повтор; у старого расписания без дат — день недели. */
export function WhenSummary({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { start_date: start, end_date: end, frequency } = basket.schedule ?? {};
  if (start && end && frequency) {
    return (
      <p className="text-body tnum">
        {formatDateRange(start, end, locale)}, {repeatTerms(basket.kind, frequency, t)}
      </p>
    );
  }
  return (
    <p className="text-body">
      <BasketTerms basket={basket} />
    </p>
  );
}
