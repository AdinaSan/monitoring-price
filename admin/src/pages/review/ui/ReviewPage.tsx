import {
  appIcons,
  cn,
  EmptyState,
  ResponsiveDialog,
  ResponsiveSelect,
  Skeleton,
  useIsMobile,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useReviewRows, useReviewStores, useReviewWaves } from "@/entities/review";
import { hasPermission, useSession } from "@/entities/session";
import { ReturnRowDialog } from "@/features/review-actions";
import type { ReviewRow, ReviewRowFilter } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { collectionLabels } from "@/shared/lib/format-values";
import { PageTitle, QueryErrorState } from "@/shared/ui";
import { MarketHeader } from "@/widgets/review-market-header";
import { ReviewMarketList } from "@/widgets/review-markets";
import { RowPanel } from "@/widgets/review-row-panel";
import { ReviewRowsSection } from "./ReviewRowsSection";

/**
 * «Проверка» (AD-5.01…5.05, макеты Review, ReviewReturn, ReviewApprove): маркеты волны слева, строки
 * выбранного маркета, панель строки справа (на телефоне — шторкой), передача на утверждение и утверждение.
 */
export function ReviewPage() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const me = useSession();
  const isMobile = useIsMobile();
  const waves = useReviewWaves();
  const [waveId, setWaveId] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<ReviewRowFilter>("all");
  const [returning, setReturning] = useState<ReviewRow | null>(null);
  const waveList = waves.data?.items ?? [];
  const currentWave = waveId ?? waveList[0]?.id ?? null;
  const waveLabels = collectionLabels(waveList, locale);
  const stores = useReviewStores(currentWave);
  const store = stores.data?.find((item) => item.task_id === taskId) ?? null;
  const rows = useReviewRows(store?.task_id ?? null, filter);
  const selected = rows.data?.find((row) => row.id === selectedId) ?? null;
  const noWaves = !waves.isPending && waves.error === null && waveList.length === 0;
  const editable =
    hasPermission(me, "review.edit") &&
    store?.sent_to_approval_at === null &&
    store.status !== "approved";
  const panel = selected ? (
    <RowPanel row={selected} editable={editable} onReturn={setReturning} />
  ) : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <PageTitle>{t("nav.review")}</PageTitle>
        <ResponsiveSelect
          className="sm:w-72"
          title={t("review_screen.wave")}
          placeholder={waves.isPending ? "…" : t("review_screen.no_waves")}
          options={waveList.map((wave) => ({
            value: wave.id,
            label: waveLabels.get(wave.id) ?? "",
          }))}
          value={currentWave ?? undefined}
          onValueChange={(value) => {
            setWaveId(value);
            setTaskId(null);
            setSelectedId(null);
          }}
        />
      </div>
      {waves.error ? (
        <QueryErrorState error={waves.error} onRetry={() => void waves.refetch()} />
      ) : null}
      {noWaves ? (
        <EmptyState
          icon={appIcons.time}
          title={t("review_screen.no_waves")}
          description={t("review_screen.no_waves_text")}
        />
      ) : (
        <div
          className={cn(
            "grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]",
            // Третья колонка — только когда открыта панель строки, иначе таблица сжимается впустую.
            panel && !isMobile && "xl:grid-cols-[16rem_minmax(0,1fr)_22rem]",
          )}
        >
          {stores.isPending && currentWave !== null ? (
            <Skeleton className="h-64 w-full rounded-card" />
          ) : stores.error ? (
            <QueryErrorState
              error={stores.error}
              onRetry={() => void stores.refetch()}
              variant="block"
            />
          ) : (
            <ReviewMarketList
              stores={stores.data ?? []}
              selectedId={taskId}
              onSelect={(id) => {
                setTaskId(id);
                setSelectedId(null);
              }}
            />
          )}
          <div className="flex min-w-0 flex-col gap-4">
            {store === null ? (
              <EmptyState
                title={
                  stores.data?.length === 0
                    ? t("review_screen.no_markets")
                    : t("review_screen.pick_market")
                }
              />
            ) : (
              <>
                <MarketHeader store={store} collection={waveLabels.get(currentWave ?? "") ?? ""} />
                <ReviewRowsSection
                  key={store.task_id}
                  rows={rows.data ?? []}
                  loading={rows.isPending}
                  error={rows.error}
                  onRetry={() => void rows.refetch()}
                  canSend={store.send_block === null}
                  filter={filter}
                  onFilterChange={setFilter}
                  editable={editable}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onReturn={setReturning}
                />
              </>
            )}
          </div>
          {!isMobile && panel ? (
            <aside className="rounded-card border border-border bg-surface-1 p-4 xl:col-start-3 max-xl:lg:col-span-2">
              {panel}
            </aside>
          ) : null}
        </div>
      )}
      {isMobile ? (
        <ResponsiveDialog
          open={selected !== null}
          onOpenChange={(open) => (open ? undefined : setSelectedId(null))}
          title={t("review_screen.details_title")}
          closeLabel={t("header.close")}
        >
          {panel}
        </ResponsiveDialog>
      ) : null}
      <ReturnRowDialog
        row={returning}
        onOpenChange={(open) => (open ? undefined : setReturning(null))}
      />
    </div>
  );
}
