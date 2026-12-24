import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { BasketKindTag, BasketStateTag, goodsSource } from "@/entities/basket";
import type { Basket, NextWavePreview } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { EMPTY_VALUE, shortDate } from "@/shared/lib/format-values";

/** Дата следующей волны (из общего ответа списка): день старта и номер; прочерк, если волны не будет или ответ ещё не пришёл. */
export function NextWaveCell({ next }: { next: NextWavePreview | undefined }) {
  const { locale } = useLocale();
  if (!next?.start_date || next.blockers.length > 0) {
    return <span className="text-text-secondary">{EMPTY_VALUE}</span>;
  }
  return (
    <span className="tnum">
      {shortDate(next.start_date, locale)} · №{next.number}
    </span>
  );
}

/** Версия и число SKU, под ними — откуда состав. */
export function VersionCell({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const version = basket.active_version;
  return (
    <span className="flex flex-col">
      <span className="tnum">
        {version
          ? t("baskets.version_line", { version: version.version, count: version.items_count })
          : t("baskets.no_version")}
      </span>
      <span className="text-label text-text-secondary">{goodsSource(basket, t)}</span>
    </span>
  );
}

/** Тип, состояние и предупреждение, если запущенной корзине нечего собирать. */
export function BasketStatus({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const launched = basket.archived_at === null && basket.schedule?.is_active === true;
  return (
    <span className="flex flex-wrap items-center gap-1">
      <BasketKindTag basket={basket} />
      <BasketStateTag basket={basket} />
      {launched && basket.active_version === null ? (
        <StatusTag status="warning">{t("baskets.status_not_ready")}</StatusTag>
      ) : null}
    </span>
  );
}
