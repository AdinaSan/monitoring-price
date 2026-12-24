import { Banner, Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useNextWave } from "@/entities/basket";
import type { WaveBlocker } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { lastCollectionMoment, shortDate } from "@/shared/lib/format-values";
import { QueryErrorState } from "@/shared/ui";

const BLOCKER_KEYS = {
  basket_archived: "baskets.blocker_basket_archived",
  schedule_missing: "baskets.blocker_schedule_missing",
  schedule_inactive: "baskets.blocker_schedule_inactive",
  no_active_version: "baskets.blocker_no_active_version",
  schedule_finished: "baskets.blocker_schedule_finished",
  nothing_to_collect: "baskets.blocker_nothing_to_collect",
} as const satisfies Record<WaveBlocker, string>;

/** Предпросмотр следующей волны из API: номер, старт, срок сбора, причины, по которым волна не создастся. */
export function NextWavePreview({ basketId }: { basketId: string }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const next = useNextWave(basketId);
  if (next.isPending) return <Skeleton className="h-16" />;
  if (next.error) return <QueryErrorState error={next.error} onRetry={() => void next.refetch()} />;
  const data = next.data;
  return (
    <div className="flex flex-col gap-2 rounded-card bg-surface-2 p-4" aria-live="polite">
      <h3 className="text-body-strong">{t("baskets.next_title")}</h3>
      {data.start_date && data.starts_at && data.ends_at ? (
        <p className="text-body tnum">
          {t("baskets.next_line", {
            number: data.number ?? 0,
            start: shortDate(data.start_date, locale),
            end: shortDate(lastCollectionMoment(data.ends_at), locale),
            days: data.collection_days ?? 0,
          })}
        </p>
      ) : (
        <p className="text-body text-text-secondary">{t("baskets.next_none")}</p>
      )}
      {data.due_now ? (
        <p className="text-label text-text-secondary">{t("baskets.next_due_now")}</p>
      ) : null}
      {data.blockers.length > 0 ? (
        <Banner variant="warning" title={t("baskets.blockers_title")}>
          <ul className="list-disc pl-4">
            {data.blockers.map((blocker) => (
              <li key={blocker}>{t(BLOCKER_KEYS[blocker])}</li>
            ))}
          </ul>
        </Banner>
      ) : null}
      <p className="text-label text-text-secondary">{t("baskets.next_note")}</p>
    </div>
  );
}
