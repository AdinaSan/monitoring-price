import { formatNumber } from "@pm/i18n";
import { appIcons, Button, Icon, IconButton, ResponsiveDialog, StatusTag } from "@pm/ui";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import { dateTime, money } from "@/shared/lib/format-values";
import { useViewerInput } from "../model/use-viewer-input";
import type { ViewerPhoto } from "../model/viewer-photo";

interface PhotoViewerProps {
  photos: readonly ViewerPhoto[];
  /** Номер открытого фото в `photos`. */
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

/**
 * Просмотр фото во весь экран (Photos): оригинал, стрелки и счётчик, строки SKU с ценой, кто и когда снял.
 * Окно на десктопе (стрелки ← → листают), шторка на телефоне (листание свайпом по снимку, вниз — закрыть).
 * Оригинал открывается по подписанной ссылке в новой вкладке.
 */
export function PhotoViewer({ photos, index, onIndexChange, onClose }: PhotoViewerProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const total = photos.length;
  const photo = photos[index];
  const previous = useCallback(
    () => onIndexChange((index - 1 + total) % total),
    [index, total, onIndexChange],
  );
  const next = useCallback(() => onIndexChange((index + 1) % total), [index, total, onIndexChange]);
  const swipe = useViewerInput({ onPrevious: previous, onNext: next });
  if (!photo) return null;

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t("photos_screen.viewer_title")}
      description={`${photo.storeName} · ${t("photos_screen.viewer_counter", {
        current: formatNumber(index + 1, locale),
        total: formatNumber(total, locale),
      })}`}
      closeLabel={t("header.close")}
      size="lg"
    >
      <div className="flex flex-col gap-4">
        <div className="relative touch-pan-y overflow-hidden rounded-card bg-surface-2" {...swipe}>
          <img
            src={photo.url}
            alt={`${t("photos_screen.photo")}: ${photo.storeName}`}
            draggable={false}
            className="mx-auto aspect-3/4 max-h-[60dvh] w-full object-contain"
          />
          {total > 1 ? (
            <>
              <IconButton
                icon={appIcons.chevronLeft}
                label={t("photos_screen.viewer_prev")}
                variant="secondary"
                onClick={previous}
                className="absolute top-1/2 left-2 -translate-y-1/2"
              />
              <IconButton
                icon={appIcons.chevronRight}
                label={t("photos_screen.viewer_next")}
                variant="secondary"
                onClick={next}
                className="absolute top-1/2 right-2 -translate-y-1/2"
              />
            </>
          ) : null}
        </div>
        {total > 1 ? (
          <p className="text-center text-label text-text-secondary">
            {t("photos_screen.viewer_hint")}
          </p>
        ) : null}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
          <dt className="text-text-secondary">{t("photos_screen.viewer_operator")}</dt>
          <dd className="break-words">{photo.operatorName}</dd>
          <dt className="text-text-secondary">{t("photos_screen.filter_basket")}</dt>
          <dd>{photo.basketCode ?? "—"}</dd>
          <dt className="text-text-secondary">{t("photos_screen.viewer_taken")}</dt>
          <dd className="tnum">{dateTime(photo.takenAt ?? photo.uploadedAt, locale)}</dd>
        </dl>
        <section aria-label={t("photos_screen.viewer_rows")} className="flex flex-col gap-2">
          <h3 className="text-body-strong">{t("photos_screen.viewer_rows")}</h3>
          {photo.rows.length === 0 ? (
            <p className="text-body text-text-secondary">{t("photos_screen.viewer_no_rows")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {photo.rows.map((row) => (
                <li
                  key={row.row_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-field bg-surface-2 px-4 py-3"
                >
                  <span className="min-w-0 break-words">{row.sku.name}</span>
                  <span className="flex items-center gap-2">
                    {row.is_promo ? (
                      <StatusTag status="promo">{t("photos_screen.promo")}</StatusTag>
                    ) : null}
                    <span className="text-body-strong tnum">{money(row.shelf_price, locale)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <Button asChild variant="secondary">
          <a href={photo.url} target="_blank" rel="noreferrer">
            <Icon icon={appIcons.photo} />
            {t("photos_screen.viewer_original")}
          </a>
        </Button>
      </div>
    </ResponsiveDialog>
  );
}
