import {
  appIcons,
  Banner,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  Segment,
  useIsMobile,
  type SegmentOption,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  SourceTag,
  useCategoryReport,
  useIndexLabels,
  useIndexReport,
  type IndexFlags,
} from "@/entities/price-index";
import { HeadingHint, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import {
  categoryEntries,
  regionEntries,
  REPORT_GROUPS,
  reportMatrix,
  type ReportGroup,
} from "../model/report-matrix";
import { ReportCards, ReportTable } from "./ReportViews";

interface IndexReportCardProps {
  waveId: string;
  regionId: string | undefined;
  flags: IndexFlags;
  draft: boolean;
}

/** Отчёты по категориям, КМ и регионам (AD-11.03): PI, покрытие, аналоги и дешевле / дороже / равно. */
export function IndexReportCard({ waveId, regionId, flags, draft }: IndexReportCardProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [group, setGroup] = useState<ReportGroup>("category");
  const base = { wave_id: waveId, region_id: regionId, ...flags };
  const byRegion = useIndexReport({ ...base, slice: "chain_region" });
  const byGroup = useCategoryReport(
    group === "region" ? null : { ...base, by: group === "km" ? "km" : "category" },
  );
  const active = group === "region" ? byRegion : byGroup;
  const entries =
    group === "region"
      ? regionEntries(byRegion.data?.items ?? [])
      : categoryEntries(byGroup.data?.items ?? [], group === "km" ? "km" : "category");
  const labels = useIndexLabels(
    entries.map((entry) => entry.chainId),
    group === "category" ? entries.map((entry) => entry.group) : [],
  );
  const groupLabel = (value: string | null) => {
    if (group === "region") return labels.region(value);
    if (group === "km") return labels.km(value === null ? null : Number(value));
    return labels.category(value);
  };
  const options: SegmentOption<ReportGroup>[] = REPORT_GROUPS.map((value) => ({
    value,
    label: t(`indexes.group_${value}`),
  }));
  const pending = byRegion.data?.pending_check ?? 0;
  const View = isMobile ? ReportCards : ReportTable;

  let body;
  if (active.isPending) body = <RowsSkeleton size={isMobile ? "card" : "row"} />;
  else if (active.error) {
    body = (
      <QueryErrorState error={active.error} onRetry={() => void active.refetch()} variant="block" />
    );
  } else if (entries.length === 0) {
    body = <EmptyState icon={appIcons.searchEmpty} title={t("indexes.report_empty")} />;
  } else {
    const { chainIds, rows } = reportMatrix(entries, groupLabel, labels.chain);
    body = (
      <View
        chainIds={chainIds}
        rows={rows}
        groupTitle={t(`indexes.group_${group}`)}
        groupLabel={groupLabel}
        labels={labels}
      />
    );
  }

  return (
    <Card aria-labelledby="indexes-report">
      <CardHeader>
        <div className="mr-auto flex min-w-0">
          <HeadingHint
            title={t("indexes.report_title")}
            heading={<CardTitle id="indexes-report">{t("indexes.report_title")}</CardTitle>}
          >
            <p>{t("indexes.report_note")}</p>
          </HeadingHint>
        </div>
        {draft ? <SourceTag kind="draft" /> : null}
        <Segment
          aria-label={t("indexes.report_group")}
          options={options}
          value={group}
          onValueChange={setGroup}
        />
      </CardHeader>
      {pending > 0 ? (
        <Banner variant="warning">{t("indexes.pending_check", { count: pending })}</Banner>
      ) : null}
      {body}
    </Card>
  );
}
