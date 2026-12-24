import { appIcons, Button, Card, CardHeader, CardTitle, Icon, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useDeleteHistoryWave, useHistoryWaves, useIndexLabels } from "@/entities/price-index";
import { useCanManageSettings } from "@/entities/session";
import type { HistoryWave } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { ConfirmAction, HeadingHint, ListState } from "@/shared/ui";
import { HistoryWavesCards, HistoryWavesTable } from "./HistoryWavesViews";

/** Прошлые волны из Excel: чтобы тренды PI не начинались с нуля. Загрузка и удаление — право `settings.manage`. */
export function HistoryWavesCard({ regionId }: { regionId: string | undefined }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const canManage = useCanManageSettings();
  const waves = useHistoryWaves({ region_id: regionId });
  const remove = useDeleteHistoryWave();
  const [deleting, setDeleting] = useState<HistoryWave | null>(null);
  const labels = useIndexLabels([]);
  const View = isMobile ? HistoryWavesCards : HistoryWavesTable;
  const upload = canManage ? (
    <Button asChild>
      <Link to={ROUTES.indexesHistoryImport}>
        <Icon icon={appIcons.upload} />
        {t("indexes.history_upload")}
      </Link>
    </Button>
  ) : null;

  return (
    <Card aria-labelledby="indexes-history">
      <CardHeader>
        <div className="mr-auto flex min-w-0">
          <HeadingHint
            title={t("indexes.history_title")}
            heading={<CardTitle id="indexes-history">{t("indexes.history_title")}</CardTitle>}
          >
            <p>{t("indexes.history_lead")}</p>
          </HeadingHint>
        </div>
        {upload}
      </CardHeader>
      <ListState
        isPending={waves.isPending}
        error={waves.error}
        onRetry={() => void waves.refetch()}
        items={waves.data?.items}
        isFiltered={false}
        onReset={() => undefined}
        emptyIcon={appIcons.upload}
        emptyTitle={t("indexes.history_empty_title")}
        emptyText={t("indexes.history_empty_text")}
        emptyAction={upload}
      >
        {(items) => (
          <View waves={items} labels={labels} onDelete={canManage ? setDeleting : null} />
        )}
      </ListState>
      <ConfirmAction
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t("indexes.history_delete_title")}
        description={t("indexes.history_delete_text", {
          number: deleting?.number ?? 0,
          file: deleting?.file_name ?? "",
        })}
        confirmLabel={t("indexes.history_delete")}
        destructive
        run={() => remove.mutateAsync(deleting?.id ?? "")}
        successMessage={t("indexes.history_deleted")}
      />
    </Card>
  );
}
