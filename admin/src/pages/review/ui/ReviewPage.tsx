import {
  appIcons,
  Button,
  EmptyState,
  Icon,
  ResponsiveSelect,
  Skeleton,
  useIsMobile,
} from "@pm/ui";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { firstMarketToWork, useReviewStores, useReviewWaves } from "@/entities/review";
import { hasPermission, useSession } from "@/entities/session";
import { useLocale } from "@/shared/i18n";
import { collectionLabels } from "@/shared/lib/format-values";
import { QueryErrorState } from "@/shared/ui";
import { ReviewMarketList } from "@/widgets/review-markets";
import { useReviewLocation } from "../model/use-review-location";
import { ReviewHeading } from "./ReviewHeading";
import { ReviewMarket } from "./ReviewMarket";

/**
 * «Проверка»: слева маркеты сбора по тому, чей ход, справа — выбранный маркет по шагам: замечания →
 * без замечаний → итог. Сбор, маркет и шаг — в адресе; на телефоне список и маркет показываются по
 * очереди.
 */
export function ReviewPage() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const me = useSession();
  const isMobile = useIsMobile();
  const location = useReviewLocation();
  const waves = useReviewWaves();
  const waveList = waves.data?.items ?? [];
  const wave = waveList.find((item) => item.id === location.waveId) ?? waveList[0] ?? null;
  const waveLabels = collectionLabels(waveList, locale);
  const stores = useReviewStores(wave?.id ?? null);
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
  const { openMarket } = location;
  useEffect(() => {
    if (suggestedId !== null) openMarket(suggestedId);
  }, [suggestedId, openMarket]);
  // «Следующий маркет» и выбор на телефоне меняют весь экран: он читается с начала.
  const market = useRef<HTMLDivElement>(null);
  const toStart = useRef(false);
  const storeId = store?.task_id ?? null;
  useEffect(() => {
    if (toStart.current) market.current?.focus();
    toStart.current = false;
  }, [storeId]);
  const showMarket = (taskId: string) => {
    toStart.current = true;
    openMarket(taskId);
  };
  const next = firstMarketToWork(
    storeList.filter((item) => item !== store),
    can,
  );
  const noWaves = !waves.isPending && waves.error === null && waveList.length === 0;
  const alone = isMobile && store !== null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <ReviewHeading />
        {alone ? null : (
          <ResponsiveSelect
            className="sm:w-72"
            title={t("review_screen.wave")}
            placeholder={waves.isPending ? "…" : t("review_screen.no_waves")}
            options={waveList.map((item) => ({
              value: item.id,
              label: waveLabels.get(item.id) ?? "",
            }))}
            value={wave?.id}
            onValueChange={location.openWave}
          />
        )}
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
        <div className="grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
          {alone ? null : stores.isPending && wave !== null ? (
            <Skeleton className="h-64 w-full rounded-card" />
          ) : stores.error ? (
            <QueryErrorState
              error={stores.error}
              onRetry={() => void stores.refetch()}
              variant="block"
            />
          ) : (
            <ReviewMarketList
              key={wave?.id}
              stores={storeList}
              can={can}
              selectedId={store?.task_id ?? null}
              onSelect={isMobile ? showMarket : openMarket}
            />
          )}
          {store && wave ? (
            <div
              ref={market}
              tabIndex={-1}
              className="flex min-w-0 scroll-mt-24 flex-col gap-3 outline-none"
            >
              {alone ? (
                <Button variant="link" className="self-start" onClick={() => openMarket(null)}>
                  <Icon icon={appIcons.chevronLeft} />
                  {t("review_screen.back_to_markets")}
                </Button>
              ) : null}
              <ReviewMarket
                key={store.task_id}
                store={store}
                wave={wave}
                collection={waveLabels.get(wave.id) ?? ""}
                can={can}
                location={location}
                onNextMarket={next ? () => showMarket(next.task_id) : null}
              />
            </div>
          ) : isMobile && storeList.length > 0 ? null : (
            <EmptyState
              title={
                storeList.length === 0 && !stores.isPending
                  ? t("review_screen.no_markets")
                  : t("review_screen.pick_market")
              }
            />
          )}
        </div>
      )}
    </div>
  );
}
