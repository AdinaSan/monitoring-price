import { appIcons, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useExports, useRevokeExportLinks } from "@/entities/export";
import type { ExportJob } from "@/shared/api";
import { ConfirmAction, ListState } from "@/shared/ui";
import type { ParamsContext } from "../model/export-params";
import { exportParams } from "../model/export-params";
import { ExportCards } from "./ExportCards";
import { ExportTable } from "./ExportTable";

type ExportHistoryProps = Omit<ParamsContext, "t">;

/** «История выгрузок»: свои выгрузки (у суперадмина — все), новые первыми; пока собирается — опрос. */
export function ExportHistory({ waveLabel, basketOf, regionLabel }: ExportHistoryProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const jobs = useExports();
  const revoke = useRevokeExportLinks();
  const [revoking, setRevoking] = useState<ExportJob | null>(null);
  const params = (job: ExportJob) => exportParams(job, { t, waveLabel, regionLabel });
  const List = isMobile ? ExportCards : ExportTable;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-section-title">{t("export_screen.history")}</h2>
      <ListState
        isPending={jobs.isPending}
        error={jobs.error}
        onRetry={() => void jobs.refetch()}
        items={jobs.data}
        isFiltered={false}
        onReset={() => undefined}
        emptyIcon={appIcons.export}
        emptyTitle={t("export_screen.empty_title")}
        emptyText={t("export_screen.empty_text")}
        emptyAction={null}
      >
        {(items) => (
          <List
            jobs={items}
            params={params}
            basketOf={(job) => basketOf(job.wave_id)}
            onRevoke={setRevoking}
          />
        )}
      </ListState>
      <ConfirmAction
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        title={t("export_screen.revoke_title")}
        description={t("export_screen.revoke_text")}
        confirmLabel={t("export_screen.revoke_confirm")}
        destructive
        run={() => revoke.mutateAsync(revoking?.id ?? "")}
        successMessage={t("export_screen.revoke_done")}
      />
    </section>
  );
}
