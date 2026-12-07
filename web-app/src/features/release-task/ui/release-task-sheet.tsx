import { useTranslation } from "react-i18next";
import { ConfirmSheet, GroupList, GroupListItem, type OverlayOpenProps } from "@pm/ui";
import type { AppTask } from "@/shared/api/contracts/collection";
import { META_SEPARATOR } from "@/shared/config/constants";
import { storeLabel } from "@/entities/task";
import { useReleaseTask } from "../model/use-release-task";

export interface ReleaseTaskSheetProps extends Pick<OverlayOpenProps, "open" | "onOpenChange"> {
  task: AppTask;
  done: number;
  total: number;
  /** Маркет освобождён: вернуться к заданиям. */
  onReleased: () => void;
}

/** Подтверждение «Освободить маркет сейчас?» (макет ReleaseSheet): данные сохранятся, задание останется «В работе». */
export function ReleaseTaskSheet({
  task,
  done,
  total,
  open,
  onOpenChange,
  onReleased,
}: ReleaseTaskSheetProps) {
  const { t } = useTranslation();
  const release = useReleaseTask(task.id);

  return (
    <ConfirmSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("app.release.title")}
      description={t("app.release.text")}
      confirmLabel={t("common.release")}
      cancelLabel={t("app.release.continue")}
      onConfirm={async () => {
        await release.mutateAsync();
        onReleased();
      }}
    >
      <GroupList>
        <GroupListItem title={[storeLabel(task.store), task.basket.code].join(META_SEPARATOR)} />
        <GroupListItem
          title={t("app.release.collected")}
          value={t("common.progress", { done, total })}
        />
      </GroupList>
    </ConfirmSheet>
  );
}
