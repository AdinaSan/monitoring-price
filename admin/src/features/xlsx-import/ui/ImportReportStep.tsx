import { Banner, Button, toast } from "@pm/ui";
import type { TFunction } from "i18next";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { describeError, type ImportRowFilter } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useApplyImport, useDiscardImport, useImportReport } from "../api/use-import";
import { classifyImportError } from "../model/import-failure";
import type { ImportKind, ImportView } from "../model/import-view";
import { ImportActionBar } from "./ImportActionBar";
import { ImportColumnsInfo } from "./ImportColumnsInfo";
import { ImportComparison } from "./ImportComparison";
import { ImportCompetitorsInfo } from "./ImportCompetitorsInfo";
import { ImportHistoryInfo } from "./ImportHistoryInfo";
import { ImportPricingInfo } from "./ImportPricingInfo";
import { ImportSetChanges } from "./ImportSetChanges";
import { ImportRowsSection } from "./ImportRowsSection";
import { ImportSummary } from "./ImportSummary";

const APPLY_LABEL = {
  sku: "xlsx_import.apply",
  basket: "xlsx_import.apply_basket",
  history: "xlsx_import.apply_history",
  pricing: "xlsx_import.apply",
} as const satisfies Record<Exclude<ImportKind["type"], "competitor">, string>;

/** Подпись «Применить»: у конкурентов — сколько маркетов добавится. */
function applyLabel(t: TFunction, kind: ImportKind, view: ImportView): string {
  if (kind.type !== "competitor") return t(APPLY_LABEL[kind.type]);
  const count = view.competitors?.plan.new_stores ?? 0;
  return count > 0 ? t("competitors.import_apply", { count }) : t("xlsx_import.apply");
}

type RestartCode = "IMPORT_OUTDATED" | "IMPORT_EXPIRED" | "IMPORT_DISCARDED";

interface ImportReportStepProps {
  kind: ImportKind;
  importId: string;
  onApplied: (view: ImportView) => void;
  /** Начать заново: вернуться к выбору файла. */
  onRestart: () => void;
}

/** Результат проверки: сводка, колонки, сравнение, построчный отчёт и действия «Применить» / «Отменить». */
export function ImportReportStep({ kind, importId, onApplied, onRestart }: ImportReportStepProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [filter, setFilter] = useState<ImportRowFilter>("all");
  const [page, setPage] = useState(1);
  const [restart, setRestart] = useState<RestartCode | null>(null);
  const report = useImportReport(kind, importId, filter, page);
  const apply = useApplyImport(kind);
  const discard = useDiscardImport(kind);
  const view = report.data;
  useEffect(() => {
    if (view?.status === "applied") onApplied(view);
  }, [view, onApplied]);

  const onApply = () =>
    apply.mutate(importId, {
      onSuccess: onApplied,
      onError: (error) => {
        const failure = classifyImportError(error);
        if (failure.kind === "restart") setRestart(failure.code);
        else if (failure.kind === "applied" || failure.kind === "has_errors") void report.refetch();
        else toast.error(describeError(error, locale));
      },
    });
  const leave = (message: string | null) =>
    discard.mutate(importId, {
      onSuccess: () => {
        if (message) toast.success(message);
        onRestart();
      },
      onError: (error) => toast.error(describeError(error, locale)),
    });

  if (restart) {
    return (
      <div className="flex flex-col gap-4">
        <Banner variant="error" role="alert">
          {t(`xlsx_import.restart_${restart}`)}
        </Banner>
        <ActionRestart onRestart={onRestart} />
      </div>
    );
  }
  if (!view) {
    return report.error ? (
      <Banner variant="error">{describeError(report.error, locale)}</Banner>
    ) : (
      <p role="status" className="text-body text-text-secondary">
        {t("common.loading")}
      </p>
    );
  }
  if (view.status === "applied") return null;
  return (
    <div className="flex flex-col gap-6">
      <ImportSummary view={view} />
      {view.basket ? <ImportComparison info={view.basket} /> : null}
      {view.history ? <ImportHistoryInfo info={view.history} /> : null}
      {view.setChanges ? <ImportSetChanges changes={view.setChanges} /> : null}
      {view.pricing ? <ImportPricingInfo info={view.pricing} /> : null}
      {view.competitors ? <ImportCompetitorsInfo info={view.competitors} /> : null}
      <ImportColumnsInfo view={view} />
      <ImportRowsSection
        view={view}
        filter={filter}
        onFilter={(next) => {
          setFilter(next);
          setPage(1);
        }}
        onPage={setPage}
        isFetching={report.isFetching}
        error={report.error}
        onRetry={() => void report.refetch()}
      />
      <ImportActionBar
        canApply={view.canApply}
        applyLabel={applyLabel(t, kind, view)}
        applying={apply.isPending}
        busy={apply.isPending || discard.isPending}
        onApply={onApply}
        onCancel={() => leave(t("xlsx_import.cancelled"))}
        onReupload={() => leave(null)}
      />
    </div>
  );
}

function ActionRestart({ onRestart }: { onRestart: () => void }) {
  const { t } = useTranslation();
  return (
    <Button className="self-start" onClick={onRestart}>
      {t("xlsx_import.upload_again")}
    </Button>
  );
}
