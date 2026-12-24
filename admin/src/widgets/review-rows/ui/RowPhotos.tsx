import { cn, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { ReviewRow } from "@/shared/api";

/** Открыть просмотр фото строки, начиная с фото номер `index`. */
export type OpenRowPhotos = (row: ReviewRow, index: number) => void;

interface RowPhotosProps {
  row: ReviewRow;
  onPhotos: OpenRowPhotos;
  className?: string;
}

/** Миниатюры фото ценника: по нажатию открывается просмотр. Фото нет — так и написано. */
export function RowPhotos({ row, onPhotos, className }: RowPhotosProps) {
  const { t } = useTranslation();
  if (row.photos.length === 0) {
    return (
      <StatusTag status="unchecked" icon={false} className={className}>
        {t("review_screen.no_photos")}
      </StatusTag>
    );
  }
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {row.photos.map((photo, index) => (
        <button
          key={photo.id}
          type="button"
          onClick={() => onPhotos(row, index)}
          aria-label={t("review_screen.photo_of", { name: row.sku.name })}
          className="cursor-zoom-in rounded-tag focus-visible:focus-ring"
        >
          <img src={photo.thumb_url} alt="" className="size-thumb-lg rounded-tag object-cover" />
        </button>
      ))}
    </div>
  );
}
