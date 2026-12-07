import { useTranslation } from "react-i18next";
import { StatusTag, type StatusTagStatus } from "@pm/ui";
import { useObjectUrl } from "@/entities/photo";
import type { QueuedPhoto, QueuedPhotoStatus } from "@/shared/lib/offline-db";

/** Статус фото → тег и подпись (`app.photo.status_*`). */
const TAG: Record<Exclude<QueuedPhotoStatus, "draft">, StatusTagStatus> = {
  sent: "checked",
  uploading: "in-progress",
  pending: "unchecked",
  failed: "error",
};

export interface PhotoItemProps {
  photo: QueuedPhoto;
}

/** Строка «Фото визита»: миниатюра с телефона, сколько SKU отмечено и статус отправки. */
export function PhotoItem({ photo }: PhotoItemProps) {
  const { t } = useTranslation();
  const url = useObjectUrl(photo.blob);
  const status = photo.status === "draft" ? "pending" : photo.status;
  const label = {
    sent: t("app.photo.status_sent"),
    uploading: t("app.photo.status_uploading"),
    pending: t("app.photo.status_pending"),
    failed: t("app.photo.status_failed"),
  }[status];
  return (
    <li className="flex items-center gap-3 py-2">
      {url ? (
        <img
          src={url}
          alt={t("app.photo.preview")}
          className="size-16 flex-none rounded-tag object-cover"
        />
      ) : (
        <div className="size-16 flex-none rounded-tag bg-surface-2" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-body">
          {t("app.photo.sku_count", { count: photo.rowIds.length })}
        </span>
        <StatusTag status={TAG[status]} className="self-start">
          {label}
        </StatusTag>
      </div>
    </li>
  );
}
