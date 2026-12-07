import { Banner, ResponsiveDialog, ResponsiveSelect, Skeleton } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ComparisonView, useCompareVersions } from "@/entities/basket";
import type { BasketVersion } from "@/shared/api";
import { QueryErrorState } from "@/shared/ui";

interface CompareDialogProps {
  basketId: string;
  versions: readonly BasketVersion[];
  open: boolean;
  onClose: () => void;
}

/** Сравнение любых двух версий: «было» и «стало» выбираются из списка (по умолчанию — предыдущая и самая новая). */
export function CompareDialog({ basketId, versions, open, onClose }: CompareDialogProps) {
  const { t } = useTranslation();
  const [newer, older] = versions;
  const [fromId, setFromId] = useState<string | null>(older?.id ?? null);
  const [toId, setToId] = useState<string | null>(newer?.id ?? null);
  const same = fromId !== null && fromId === toId;
  const compare = useCompareVersions(basketId, same ? null : fromId, same ? null : toId);
  const options = versions.map((item) => ({
    value: item.id,
    label: `${t("baskets.version_n", { version: item.version })} · ${t(`baskets.version_${item.status}`)}`,
  }));
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      size="lg"
      title={t("baskets.compare_title")}
      closeLabel={t("header.close")}
    >
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="text-label text-text-secondary">{t("baskets.compare_from")}</span>
            <ResponsiveSelect
              title={t("baskets.compare_from")}
              placeholder={t("baskets.compare_pick")}
              options={options}
              value={fromId ?? undefined}
              onValueChange={setFromId}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-label text-text-secondary">{t("baskets.compare_to")}</span>
            <ResponsiveSelect
              title={t("baskets.compare_to")}
              placeholder={t("baskets.compare_pick")}
              options={options}
              value={toId ?? undefined}
              onValueChange={setToId}
            />
          </div>
        </div>
        {same ? <Banner variant="info">{t("baskets.compare_same")}</Banner> : null}
        {compare.isFetching && !compare.data ? <Skeleton className="h-32" /> : null}
        {compare.error ? (
          <QueryErrorState error={compare.error} onRetry={() => void compare.refetch()} />
        ) : null}
        {compare.data && !same ? <ComparisonView comparison={compare.data} /> : null}
      </div>
    </ResponsiveDialog>
  );
}
