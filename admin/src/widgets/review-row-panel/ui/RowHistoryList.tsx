import { formatDate, formatPrice } from "@pm/i18n";
import { GroupList, GroupListItem, Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useRowHistory } from "@/entities/review";
import { useLocale } from "@/shared/i18n/use-locale";
import { MetaParts } from "@/shared/ui";
import type { TFunction } from "i18next";
import { RETURN_REASONS } from "@/shared/api";

/** Причина возврата приходит строкой: показываем только известные коды. */
function reasonLabel(reason: string | null, t: TFunction): string[] {
  const known = RETURN_REASONS.find((item) => item === reason);
  return known ? [t(`review.reason_${known}`)] : [];
}

/** История строки: действие, кто и когда, цена после действия, причина и комментарий. */
export function RowHistoryList({ rowId }: { rowId: string }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const history = useRowHistory(rowId);
  if (history.isPending) return <Skeleton className="h-16 w-full rounded-card" />;
  const items = history.data?.items ?? [];
  if (items.length === 0) {
    return <p className="text-body text-text-secondary">{t("review_screen.history_empty")}</p>;
  }
  return (
    <GroupList>
      {[...items].reverse().map((item) => {
        const price = item.new_value?.shelf_price;
        const parts = [
          item.actor?.full_name ?? t("review_screen.system"),
          formatDate(new Date(item.created_at), locale, "dateTime"),
          ...(typeof price === "number" ? [formatPrice(price, locale)] : []),
          ...reasonLabel(item.reason, t),
        ];
        return (
          <GroupListItem
            key={item.id}
            title={t(`review_screen.action_${item.action}`)}
            meta={
              <>
                <MetaParts parts={parts} />
                {item.comment ? <span className="block">{item.comment}</span> : null}
              </>
            }
          />
        );
      })}
    </GroupList>
  );
}
