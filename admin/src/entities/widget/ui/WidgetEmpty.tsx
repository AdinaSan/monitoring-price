import { Button } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { PriceComparison } from "@/shared/api";
import { emptyStateKey, WAITING_REASONS, type EmptyReason } from "../model/empty-state";

interface WidgetEmptyProps {
  reason: EmptyReason;
  compare?: PriceComparison;
  onOpenSettings?: () => void;
}

/** Пустой виджет: почему нет данных и что сделать дальше. */
export function WidgetEmpty({ reason, compare, onOpenSettings }: WidgetEmptyProps) {
  const { t } = useTranslation();
  const key = emptyStateKey(reason, compare);
  const needsSku = key === "needs_sku";
  const action = onOpenSettings && !WAITING_REASONS.has(reason);
  return (
    <div
      data-empty={key}
      className="flex grow flex-col items-center justify-center gap-2 py-6 text-center"
    >
      <p className="text-body-strong">{t(`widgets.empty.${key}.title`)}</p>
      <p className="text-body text-text-secondary">
        {needsSku && !onOpenSettings
          ? t("widgets.empty.needs_sku.hint_here")
          : t(`widgets.empty.${key}.hint`)}
      </p>
      {action ? (
        <Button variant={needsSku ? "primary" : "secondary"} onClick={onOpenSettings}>
          {needsSku ? t("widgets.empty.needs_sku.action") : t("widgets.empty.action")}
        </Button>
      ) : null}
    </div>
  );
}
