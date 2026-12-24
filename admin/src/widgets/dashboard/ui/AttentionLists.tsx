import { formatDelta, formatPrice } from "@pm/i18n";
import { Button, GroupList, StatusTag, type StatusTagStatus } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { BasketLink, MarketReviewLink, OperatorLink, SkuLink } from "@/entities/link";
import type {
  AttentionMarketKind,
  DashboardAttentionMarket,
  DashboardAttentionRow,
} from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { wavePeriod } from "@/shared/lib/format-values";

/** Вид тега причины, по которой маркет требует внимания. */
const KIND_TAG: Readonly<Record<AttentionMarketKind, StatusTagStatus>> = {
  overdue: "error",
  not_collected: "error",
  rework: "rework",
  stuck: "in-progress",
};

const SEPARATOR = " · ";
const DEVIATION_DIGITS = 1;

interface ReviewLinkProps {
  waveId: string;
  taskId: string;
  /** Что откроется — для скринридера: ссылки в списке подписаны одинаково. */
  name: string;
}

function ReviewLink({ waveId, taskId, name }: ReviewLinkProps) {
  const { t } = useTranslation();
  return (
    <Button asChild variant="link" size="sm">
      <Link
        to={reviewPath(waveId, taskId)}
        aria-label={t("dashboard_screen.attention_review_aria", { name })}
      >
        {t("dashboard_screen.attention_review")}
      </Link>
    </Button>
  );
}

/** Маркеты, требующие решения: сеть · маркет, корзина с периодом сбора и оператор, причины тегами (Q-53). */
export function AttentionMarkets({ items }: { items: readonly DashboardAttentionMarket[] }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <GroupList variant="outline">
      {items.map((market) => (
        <div
          key={market.task_id}
          className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4 last:border-b-0"
        >
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-body-strong break-words">
              <MarketReviewLink waveId={market.wave_id} taskId={market.task_id}>
                {market.store.chain_name} · {market.store.name}
              </MarketReviewLink>
            </span>
            <span className="text-label text-text-secondary">
              <BasketLink basketId={market.basket.id}>{market.basket.code}</BasketLink>
              {` · ${wavePeriod(market.wave_starts_at, market.wave_ends_at, locale)}`}
              {market.operator ? (
                <>
                  {SEPARATOR}
                  <OperatorLink operator={market.operator} />
                </>
              ) : null}
            </span>
            <span className="flex flex-wrap gap-1.5">
              {market.kinds.map((kind) => (
                <StatusTag key={kind} status={KIND_TAG[kind]}>
                  {t(`dashboard_screen.kind_${kind}`)}
                </StatusTag>
              ))}
            </span>
          </div>
          <ReviewLink
            waveId={market.wave_id}
            taskId={market.task_id}
            name={`${market.store.chain_name} · ${market.store.name} · ${market.basket.code}`}
          />
        </div>
      ))}
    </GroupList>
  );
}

/** Строки «Внимание»: SKU, маркет, «прошлая → новая цена · отклонение» и первое предупреждение. */
export function AttentionRows({ items }: { items: readonly DashboardAttentionRow[] }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <GroupList variant="outline">
      {items.map((row) => {
        const warning = row.warnings[0];
        const change =
          row.previous_price !== null && row.shelf_price !== null
            ? `${formatPrice(row.previous_price, locale)} → ${formatPrice(row.shelf_price, locale)}`
            : null;
        return (
          <div
            key={row.id}
            className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4 last:border-b-0"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-body-strong break-words">
                <SkuLink skuId={row.sku.id}>{row.sku.name}</SkuLink>
              </span>
              <span className="text-label text-text-secondary">
                <MarketReviewLink waveId={row.wave_id} taskId={row.task_id}>
                  {row.store.chain_name} · {row.store.name}
                </MarketReviewLink>
              </span>
              {change ? (
                <span className="text-label tnum">
                  {change}
                  {row.deviation_percent === null
                    ? ""
                    : ` · ${formatDelta(row.deviation_percent, locale, {
                        unit: "percent",
                        fractionDigits: DEVIATION_DIGITS,
                      })} ${t("dashboard_screen.vs_previous")}`}
                </span>
              ) : null}
              {warning ? (
                <span>
                  <StatusTag status={warning === "extra_zero" ? "error" : "warning"}>
                    {t(`dashboard_screen.warn_${warning}`)}
                  </StatusTag>
                </span>
              ) : null}
            </div>
            <ReviewLink
              waveId={row.wave_id}
              taskId={row.task_id}
              name={`${row.sku.name}, ${row.store.chain_name} · ${row.store.name}`}
            />
          </div>
        );
      })}
    </GroupList>
  );
}
