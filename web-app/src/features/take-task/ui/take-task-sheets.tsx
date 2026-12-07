import { useTranslation } from "react-i18next";
import { formatDuration } from "@pm/i18n";
import { Avatar, Button, ConfirmSheet, GroupList, GroupListItem, ResponsiveDialog } from "@pm/ui";
import { storeLabel } from "@/entities/task";
import { META_SEPARATOR, MS_PER_SECOND } from "@/shared/config/constants";
import { useNow } from "@/shared/lib/use-now";
import { useLocale } from "@/shared/i18n/use-locale";
import type { TakeFlow } from "../model/use-take-flow";

export interface TakeTaskSheetsProps {
  flow: TakeFlow;
  /** «Выбрать другой маркет»: закрыть шторку и вернуться к списку заданий. */
  onChooseAnother: () => void;
}

/** Шторки взятия маркета: «Освободить и перейти» (TasksSwitch) и «Маркет занят» (StateBusy). */
export function TakeTaskSheets({ flow, onChooseAnother }: TakeTaskSheetsProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const now = useNow(MS_PER_SECOND);
  const { sheet } = flow;

  return (
    <>
      <ConfirmSheet
        open={sheet?.kind === "switch"}
        onOpenChange={(open) => {
          if (!open) flow.closeSheet("switch");
        }}
        title={t("app.take.switch_title")}
        description={t("app.take.switch_text")}
        confirmLabel={t("app.take.switch_go")}
        cancelLabel={t("app.take.cancel")}
        onConfirm={flow.confirmSwitch}
      >
        {sheet?.kind === "switch" ? (
          <GroupList>
            <GroupListItem
              title={sheet.active.store_name}
              meta={t("app.take.switch_now")}
              value={t("common.progress", { done: sheet.active.done, total: sheet.active.total })}
            />
            <GroupListItem
              title={[storeLabel(sheet.target.store), sheet.target.basket.code].join(
                META_SEPARATOR,
              )}
              meta={t("app.take.switch_next")}
            />
          </GroupList>
        ) : null}
      </ConfirmSheet>

      <ResponsiveDialog
        open={sheet?.kind === "busy"}
        onOpenChange={(open) => {
          if (!open) flow.closeSheet("busy");
        }}
        title={t("app.take.busy_title")}
        description={
          sheet?.kind === "busy"
            ? t("app.take.busy_text", {
                name: sheet.details.locked_by_name,
                done: sheet.details.done,
                total: sheet.details.total,
                time: formatDuration(
                  Math.max(
                    Math.round((Date.parse(sheet.details.expires_at) - now) / MS_PER_SECOND),
                    0,
                  ),
                  locale,
                ),
              })
            : undefined
        }
        closeLabel={t("app.auth.close")}
        footer={<Button onClick={onChooseAnother}>{t("app.take.busy_other")}</Button>}
      >
        {sheet?.kind === "busy" ? (
          <GroupList>
            <GroupListItem
              title={
                <span className="flex items-center gap-3">
                  <Avatar name={sheet.details.locked_by_name} size="sm" />
                  <span className="font-bold">{sheet.details.locked_by_name}</span>
                </span>
              }
              value={t("common.progress", { done: sheet.details.done, total: sheet.details.total })}
            />
          </GroupList>
        ) : null}
      </ResponsiveDialog>
    </>
  );
}
