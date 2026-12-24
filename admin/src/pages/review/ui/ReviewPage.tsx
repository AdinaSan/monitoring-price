import {
  appIcons,
  Button,
  cn,
  EmptyState,
  Icon,
  ResponsiveDialog,
  ResponsiveSelect,
  Skeleton,
  useIsMobile,
} from "@pm/ui";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  firstMarketToWork,
  useReviewRows,
  useReviewStores,
  useReviewWaves,
} from "@/entities/review";
import { hasPermission, useSession } from "@/entities/session";
import { fromReviewRow, PhotoViewer } from "@/features/photo-viewer";
import { ReturnRowDialog } from "@/features/review-actions";
import type { ReviewRow } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { collectionLabels } from "@/shared/lib/format-values";
import { PageTitle, QueryErrorState } from "@/shared/ui";
import { ReviewMarketList } from "@/widgets/review-markets";
import { RowPanel } from "@/widgets/review-row-panel";
import { useReviewLocation } from "../model/use-review-location";
import { ReviewRowsSection } from "./ReviewRowsSection";

/**
 * «Проверка» (AD-12.01, макет «Проверка»): слева маркеты сбора по тому, чей ход, справа — выбранный
 * маркет: «Принять без замечаний», строки с замечаниями карточками, передача на утверждение и
 * утверждение. Сбор и маркет — в адресе; на телефоне список и маркет показываются по очереди.
 */
export function ReviewPage() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const me = useSession();
  const isMobile = useIsMobile();
  const location = useReviewLocation();
  const waves = useReviewWaves();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{ row: ReviewRow; index: number } | null>(null);
  const openPhotos = (row: ReviewRow, index: number) => setViewing({ row, index });
  const [returning, setReturning] = useState<ReviewRow | null>(null);
  const waveList = waves.data?.items ?? [];
  const currentWave =
    waveList.find((wave) => wave.id === location.waveId)?.id ?? waveList[0]?.id ?? null;
  const waveLabels = collectionLabels(waveList, locale);
  const stores = useReviewStores(currentWave);
  const storeList = stores.data ?? [];
  const can = {
    edit: hasPermission(me, "review.edit"),
    approve: hasPermission(me, "review.approve"),
  };
  // На компьютере сразу открыт первый маркет, где есть работа; на телефоне сначала список.
  const suggested = isMobile || location.taskId !== null ? null : firstMarketToWork(storeList, can);
  const store = storeList.find((item) => item.task_id === location.taskId) ?? suggested;
  // Открытый маркет закрепляется в адресе: иначе после возврата строки он сменил бы группу и
  // экран сам перешёл бы на другой маркет.
  const suggestedId = suggested?.task_id ?? null;
  const { openMarket: pinMarket } = location;
  useEffect(() => {
    if (suggestedId !== null) pinMarket(suggestedId);
  }, [suggestedId, pinMarket]);
  const rows = useReviewRows(store?.task_id ?? null, "all");
  const selected = rows.data?.find((row) => row.id === selectedId) ?? null;
  const noWaves = !waves.isPending && waves.error === null && waveList.length === 0;
  const editable = can.edit && store?.sent_to_approval_at === null && store.status !== "approved";
  const panel = selected ? (
    <RowPanel
      row={selected}
      editable={editable}
      canThank={can.edit}
      onReturn={setReturning}
      onPhotos={openPhotos}
    />
  ) : null;
  const openMarket = (taskId: string | null) => {
    location.openMarket(taskId);
    setSelectedId(null);
  };
  const showList = !isMobile || store === null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <PageTitle>{t("nav.review")}</PageTitle>
          <p className="max-w-prose text-body text-text-secondary">{t("review_screen.lead")}</p>
        </div>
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
            location.openWave(value);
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
            "grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]",
            // Третья колонка — только когда открыты подробности строки.
            panel && !isMobile && "xl:grid-cols-[18rem_minmax(0,1fr)_22rem]",
          )}
        >
          {!showList ? null : stores.isPending && currentWave !== null ? (
            <Skeleton className="h-64 w-full rounded-card" />
          ) : stores.error ? (
            <QueryErrorState
              error={stores.error}
              onRetry={() => void stores.refetch()}
              variant="block"
            />
          ) : (
            <ReviewMarketList
              stores={storeList}
              selectedId={store?.task_id ?? null}
              onSelect={openMarket}
            />
          )}
          {store === null ? (
            isMobile && storeList.length > 0 ? null : (
              <EmptyState
                title={
                  storeList.length === 0 && !stores.isPending
                    ? t("review_screen.no_markets")
                    : t("review_screen.pick_market")
                }
              />
            )
          ) : (
            <div className="flex min-w-0 flex-col gap-3">
              {isMobile ? (
                <Button variant="link" className="self-start" onClick={() => openMarket(null)}>
                  <Icon icon={appIcons.chevronLeft} />
                  {t("review_screen.back_to_markets")}
                </Button>
              ) : null}
              <ReviewRowsSection
                key={store.task_id}
                store={store}
                basketId={waveList.find((wave) => wave.id === currentWave)?.basket.id ?? null}
                collection={waveLabels.get(currentWave ?? "") ?? ""}
                rows={rows.data}
                loading={rows.isPending}
                error={rows.error}
                onRetry={() => void rows.refetch()}
                editable={editable}
                selectedId={selectedId}
                onOpen={setSelectedId}
                onReturn={setReturning}
                onPhotos={openPhotos}
              />
            </div>
          )}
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
      {viewing && store ? (
        <PhotoViewer
          photos={fromReviewRow(viewing.row, store)}
          index={viewing.index}
          onIndexChange={(index) => setViewing({ ...viewing, index })}
          onClose={() => setViewing(null)}
        />
      ) : null}
      <ReturnRowDialog
        row={returning}
        onOpenChange={(open) => (open ? undefined : setReturning(null))}
      />
    </div>
  );
}
