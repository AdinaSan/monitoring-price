import { useTranslation } from "react-i18next";
import { OperatorLink } from "@/entities/link";
import type { PhotoFeedItem } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { dateTime, money } from "@/shared/lib/format-values";

interface PhotoCardProps {
  photo: PhotoFeedItem;
  onOpen: () => void;
}

/** Карточка фото в ленте (Photos): превью 3:4, SKU и цена, маркет, дата и оператор; нажатие открывает просмотр, имя — профиль оператора. */
export function PhotoCard({ photo, onOpen }: PhotoCardProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [first] = photo.rows;
  const price = first?.shelf_price ?? null;
  const title = first ? first.sku.name : t("photos_screen.viewer_no_rows");
  const store = `${photo.store.chain_name} · ${photo.store.name}`;
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-tap w-full cursor-zoom-in flex-col gap-2 rounded-field text-left focus-visible:focus-ring"
      >
        <img
          src={photo.thumb_url}
          alt=""
          loading="lazy"
          className="aspect-3/4 w-full rounded-field bg-surface-3 object-cover"
        />
        <span className="flex flex-col gap-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-body-strong min-w-0 break-words">{title}</span>
            {price === null ? null : (
              <span className="text-body-strong shrink-0 tnum">{money(price, locale)}</span>
            )}
          </span>
          <span className="text-label break-words text-text-secondary">{store}</span>
        </span>
      </button>
      <p className="text-caption text-text-secondary">
        {dateTime(photo.taken_at ?? photo.uploaded_at, locale)} ·{" "}
        <OperatorLink operator={photo.operator} />
      </p>
    </div>
  );
}
