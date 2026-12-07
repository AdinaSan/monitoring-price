import { appIcons, Banner, Button, Icon } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  metricName,
  splitMetrics,
  useDeleteMetric,
  useMetrics,
  useResetMetric,
} from "@/entities/metric";
import { useCanManageSettings } from "@/entities/session";
import { MetricDialog } from "@/features/edit-metric";
import type { Metric } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ConfirmAction, ListState } from "@/shared/ui";
import { MetricRow } from "./MetricRow";

type Dialog =
  | { kind: "edit"; metric: Metric | null }
  | { kind: "reset"; metric: Metric }
  | { kind: "delete"; metric: Metric };

interface GroupProps {
  title: string;
  metrics: readonly Metric[];
  canManage: boolean;
  onEdit: (metric: Metric) => void;
  onReset: (metric: Metric) => void;
  onDelete: (metric: Metric) => void;
}

function MetricGroup({ title, metrics, ...handlers }: GroupProps) {
  if (metrics.length === 0) return null;
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h3 className="text-body-strong text-text-secondary">{title}</h3>
      <ul className="flex flex-col gap-2">
        {metrics.map((metric) => (
          <MetricRow key={metric.code} metric={metric} {...handlers} />
        ))}
      </ul>
    </section>
  );
}

/** «Метрики и формулы»: стандартные метрики ТЗ (их можно изменить и вернуть) и свои; создание, правка, сброс, удаление. */
export function MetricsPanel() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canManage = useCanManageSettings();
  const metrics = useMetrics();
  const reset = useResetMetric();
  const remove = useDeleteMetric();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const target = dialog?.kind === "edit" || dialog === null ? null : dialog.metric;
  const groups = splitMetrics(metrics.data ?? []);

  const addButton = canManage ? (
    <Button variant="secondary" onClick={() => setDialog({ kind: "edit", metric: null })}>
      <Icon icon={appIcons.add} />
      {t("metrics.add")}
    </Button>
  ) : null;

  return (
    <section
      className="flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-4 md:p-6"
      aria-label={t("metrics.title")}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <h2 className="text-section-title">{t("metrics.title")}</h2>
          <p className="text-body text-text-secondary">{t("metrics.lead")}</p>
        </div>
        {addButton}
      </div>
      <Banner variant="info">{t("metrics.version_help")}</Banner>
      <ListState
        isPending={metrics.isPending}
        error={metrics.error}
        onRetry={() => void metrics.refetch()}
        items={metrics.data}
        isFiltered={false}
        onReset={() => undefined}
        emptyTitle={t("metrics.empty_title")}
        emptyText={t("metrics.empty_text")}
        emptyAction={addButton}
      >
        {() => (
          <div className="flex flex-col gap-6">
            <MetricGroup
              title={t("metrics.group_standard")}
              metrics={groups.standard}
              canManage={canManage}
              onEdit={(metric) => setDialog({ kind: "edit", metric })}
              onReset={(metric) => setDialog({ kind: "reset", metric })}
              onDelete={(metric) => setDialog({ kind: "delete", metric })}
            />
            <MetricGroup
              title={t("metrics.group_custom")}
              metrics={groups.custom}
              canManage={canManage}
              onEdit={(metric) => setDialog({ kind: "edit", metric })}
              onReset={(metric) => setDialog({ kind: "reset", metric })}
              onDelete={(metric) => setDialog({ kind: "delete", metric })}
            />
            {groups.custom.length === 0 ? (
              <p className="text-body text-text-secondary">{t("metrics.custom_empty")}</p>
            ) : null}
          </div>
        )}
      </ListState>
      {dialog?.kind === "edit" ? <MetricDialog metric={dialog.metric} onClose={close} /> : null}
      <ConfirmAction
        open={dialog?.kind === "reset"}
        onClose={close}
        title={t("metrics.reset_title", { name: target ? metricName(target, locale) : "" })}
        description={t("metrics.reset_text")}
        confirmLabel={t("metrics.reset")}
        successMessage={t("metrics.reset_done")}
        run={() => (target ? reset.mutateAsync(target.code) : Promise.resolve())}
      />
      <ConfirmAction
        open={dialog?.kind === "delete"}
        onClose={close}
        title={t("metrics.delete_title", { name: target ? metricName(target, locale) : "" })}
        description={t("metrics.delete_text")}
        confirmLabel={t("metrics.delete")}
        destructive
        successMessage={t("metrics.deleted")}
        run={() => (target ? remove.mutateAsync(target.code) : Promise.resolve())}
      />
    </section>
  );
}
