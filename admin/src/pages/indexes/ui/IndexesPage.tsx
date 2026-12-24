import { Banner, Button, Tabs, TabsContent, TabsList, TabsTrigger } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { isAwaitingApproval, useIndexLabels } from "@/entities/price-index";
import { RecalculatePiMenu } from "@/features/recalculate-pi";
import { useLocale } from "@/shared/i18n";
import { PageTitle, RowsSkeleton } from "@/shared/ui";
import { BasketIndexesCard } from "@/widgets/basket-indexes";
import { HistoryWavesCard } from "@/widgets/history-waves";
import { ContributionsCard } from "@/widgets/index-contributions";
import { IndexReportCard } from "@/widgets/index-report";
import { IndexTrendCard } from "@/widgets/index-trend";
import { MarketMedianCard } from "@/widgets/market-median";
import { INDEX_TABS, type IndexTab } from "../model/index-params";
import { shownCollectionLabel } from "../model/shown-collection";
import { useIndexPage } from "../model/use-index-page";
import { IndexesToolbar } from "./IndexesToolbar";

/**
 * «Индексы» (AD-11.01–11.03, макет Indexes): PI по конкурентам и корзинам с покрытием «найдено N из M», тренд,
 * SKU с наибольшим вкладом, отчёты по категориям, КМ и регионам, медиана рынка и прошлые волны из Excel.
 * Официальный PI — только утверждённые маркеты; «Черновик» — все внесённые цены с пометкой.
 */
export function IndexesPage() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const page = useIndexPage();
  const { params, update, indexes, flags, regionId, basketId, wave, weeks, shownWeek } = page;
  const labels = useIndexLabels([]);
  const unapproved = params.draft ? [] : weeks.unapprovedOf(shownWeek);
  const waveProps = wave ? { waveId: wave.id, regionId, flags, draft: params.draft } : null;
  const isTab = (value: string): value is IndexTab => INDEX_TABS.some((tab) => tab === value);

  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <PageTitle className="mr-auto">{t("nav.indexes")}</PageTitle>
        {wave?.source === "collected" ? (
          <RecalculatePiMenu
            waveId={wave.id}
            waveLabel={
              shownCollectionLabel(page, labels, locale) ??
              t("indexes.wave_label", {
                basket: labels.basket(wave.basket_id),
                number: wave.number,
              })
            }
            formulaVersion={indexes.data?.formula_version ?? null}
          />
        ) : null}
      </div>
      <IndexesToolbar page={page} labels={labels} />
      {unapproved.length > 0 ? (
        <Banner variant="info">
          <span className="flex flex-col items-start gap-x-4 md:-my-3 md:flex-row md:items-center">
            {t("indexes.unapproved_text", {
              baskets: [...new Set(unapproved.map((item) => item.basket.name))].join(", "),
            })}
            <Button variant="link" onClick={() => update({ draft: true })}>
              {t("indexes.show_draft")}
            </Button>
          </span>
        </Banner>
      ) : null}
      <Tabs value={params.tab} onValueChange={(tab) => isTab(tab) && update({ tab })}>
        <TabsList aria-label={t("indexes.tabs")}>
          {INDEX_TABS.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {t(`indexes.tab_${tab}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="competitors" className="flex flex-col gap-5 lg:gap-6">
          <BasketIndexesCard
            data={indexes.data}
            isPending={indexes.isPending}
            error={indexes.error}
            onRetry={() => void indexes.refetch()}
            draft={params.draft}
          />
          {basketId ? (
            <IndexTrendCard
              basketId={basketId}
              regionId={regionId}
              flags={flags}
              draft={params.draft}
              waveId={wave?.source === "collected" ? wave.id : undefined}
            />
          ) : null}
          {waveProps ? (
            <ContributionsCard
              {...waveProps}
              awaiting={isAwaitingApproval(indexes.data, basketId)}
            />
          ) : null}
        </TabsContent>
        <TabsContent value="categories">
          {waveProps ? <IndexReportCard {...waveProps} /> : <NoWave pending={indexes.isPending} />}
        </TabsContent>
        <TabsContent value="median">
          {waveProps ? <MarketMedianCard {...waveProps} /> : <NoWave pending={indexes.isPending} />}
        </TabsContent>
        <TabsContent value="history">
          <HistoryWavesCard regionId={regionId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function NoWave({ pending }: { pending: boolean }) {
  const { t } = useTranslation();
  if (pending) return <RowsSkeleton />;
  return <p className="text-body text-text-secondary">{t("indexes.no_wave")}</p>;
}
