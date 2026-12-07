import { useTranslation } from "react-i18next";
import { Icon, appIcons } from "@pm/ui";
import { useObjectUrl, useRowUnsentPhotos } from "@/entities/photo";
import type { QueuedPhoto } from "@/shared/lib/offline-db";
import type { AppRow } from "@/shared/api/contracts/collection";

const THUMB = "size-16 flex-none rounded-tag object-cover";

function PendingThumb({ photo }: { photo: QueuedPhoto }) {
  const { t } = useTranslation();
  const url = useObjectUrl(photo.blob);
  return (
    <span className="relative">
      {url ? <img src={url} alt={t("app.photo.preview")} className={THUMB} /> : null}
      <span className="absolute inset-x-0 bottom-0 rounded-b-tag bg-scrim px-1 text-center text-caption text-on-ink">
        {t("app.photo.status_pending_short")}
      </span>
    </span>
  );
}

export interface RowPhotosProps {
  row: AppRow;
  onAdd: () => void;
}

/**
 * Фото строки в карточке (макеты SkuCard, PhotoFromCard; WA-4.04): миниатюры с сервера, фото,
 * ждущие отправки, и «+» — снять ценник этого SKU.
 */
export function RowPhotos({ row, onAdd }: RowPhotosProps) {
  const { t } = useTranslation();
  const unsent = useRowUnsentPhotos(row.id);
  return (
    <div className="flex flex-col gap-2">
      <span className="text-label text-text-secondary">{t("sku.photo")}</span>
      <div className="flex flex-wrap gap-2">
        {row.photos.map((photo) => (
          <img
            key={photo.id}
            src={photo.thumb_url}
            alt={t("app.photo.preview")}
            className={THUMB}
          />
        ))}
        {unsent.map((photo) => (
          <PendingThumb key={photo.clientPhotoId} photo={photo} />
        ))}
        {row.editable ? (
          <button
            type="button"
            onClick={onAdd}
            aria-label={t("app.photo.add")}
            className="grid size-16 place-items-center rounded-tag border border-dashed border-text-secondary text-ink"
          >
            <Icon icon={appIcons.add} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
