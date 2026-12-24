import { cn, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { ReviewRow } from "@/shared/api";

/** Миниатюры фото ценника: по нажатию открывается оригинал. Фото нет — так и написано. */
export function RowPhotos({ row, className }: { row: ReviewRow; className?: string }) {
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
      {row.photos.map((photo) => (
        <a
          key={photo.id}
          href={photo.url}
          target="_blank"
          rel="noreferrer"
          aria-label={t("review_screen.photo_of", { name: row.sku.name })}
          className="rounded-tag focus-visible:focus-ring"
        >
          <img src={photo.thumb_url} alt="" className="size-thumb-lg rounded-tag object-cover" />
        </a>
      ))}
    </div>
  );
}
