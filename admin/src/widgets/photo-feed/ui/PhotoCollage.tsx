import { formatDelta } from "@pm/i18n";
import { appIcons, Card, cn, EmptyState } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { OperatorLink, SkuLink } from "@/entities/link";
import { usePhotoCollage } from "@/entities/photo";
import { fromCollage, PhotoViewer } from "@/features/photo-viewer";
import type { CollageStore, PhotoCollage as Collage } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { dateTime, money, wavePeriod } from "@/shared/lib/format-values";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";

const DEVIATION_DIGITS = 1;

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex flex-col">
      <span className="text-kpi tnum">{value}</span>
      <span className="text-label text-text-secondary">{label}</span>
    </span>
  );
}

function Deviation({ entry }: { entry: CollageStore }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const value = entry.row.deviation_from_median_percent;
  if (value === null) return null;
  if (value === 0)
    return <span className="text-label text-text-secondary">{t("photos_screen.eq_median")}</span>;
  return (
    <span className="text-label text-text-secondary tnum">
      {t("photos_screen.vs_median", {
        value: formatDelta(value, locale, { unit: "percent", fractionDigits: DEVIATION_DIGITS }),
      })}
    </span>
  );
}

function CollageTile({ entry, onOpen }: { entry: CollageStore; onOpen: () => void }) {
  const { locale } = useLocale();
  const [photo] = entry.photos;
  if (!photo) return null;
  const store = `${entry.store.chain_name} · ${entry.store.name}`;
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
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-body-strong min-w-0 break-words">{store}</span>
          <span className="text-body-strong shrink-0 tnum">
            {money(entry.row.shelf_price, locale)}
          </span>
        </span>
      </button>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-caption text-text-secondary">
          {dateTime(photo.taken_at ?? photo.uploaded_at, locale)} ·{" "}
          <OperatorLink operator={photo.operator} />
        </p>
        <Deviation entry={entry} />
      </div>
    </div>
  );
}

function CollageBody({ collage }: { collage: Collage }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [opened, setOpened] = useState<number | null>(null);
  const photos = fromCollage(collage);
  const prices = [
    [t("photos_screen.price_min"), collage.min_price?.value ?? null],
    [t("photos_screen.price_median"), collage.median_price?.value ?? null],
    [t("photos_screen.price_max"), collage.max_price?.value ?? null],
  ] as const;

  return (
    <Card className="gap-5">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-80 flex-col gap-1">
          <span className="text-label text-text-secondary">
            {t("photos_screen.collage_meta", {
              code: collage.sku.code,
              basket: collage.wave.basket.code,
              period: wavePeriod(collage.wave.starts_at, collage.wave.ends_at, locale),
            })}
          </span>
          <h2 className="text-section-title break-words">
            <SkuLink skuId={collage.sku.id}>{collage.sku.name}</SkuLink>
          </h2>
          <span className="text-label text-text-secondary tnum">
            {t("photos_screen.collage_summary", {
              photos: collage.photos,
              stores: collage.stores,
              regions: collage.regions,
            })}
          </span>
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          {prices.map(([label, value]) => (
            <Kpi key={label} label={label} value={money(value, locale)} />
          ))}
        </div>
      </div>
      {collage.items.length === 0 ? (
        <EmptyState
          icon={appIcons.photo}
          title={t("photos_screen.collage_empty_title")}
          description={t("photos_screen.collage_empty_text")}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {collage.items.map((entry, index) => (
            <li key={entry.task_id} className={cn(index === 0 && "col-span-2 row-span-2")}>
              <CollageTile
                entry={entry}
                onOpen={() =>
                  setOpened(
                    Math.max(
                      photos.findIndex((item) => item.id === entry.photos[0]?.id),
                      0,
                    ),
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}
      <p className="text-label text-text-secondary">{t("photos_screen.note")}</p>
      {opened !== null ? (
        <PhotoViewer
          photos={photos}
          index={opened}
          onIndexChange={setOpened}
          onClose={() => setOpened(null)}
        />
      ) : null}
    </Card>
  );
}

interface PhotoCollageProps {
  skuId: string;
  waveId: string;
  regionId: string | undefined;
}

/** Коллаж SKU (PhotosSku): фото одного SKU по маркетам волны, мин./медиана/макс. и отклонение каждого от медианы. */
export function PhotoCollage({ skuId, waveId, regionId }: PhotoCollageProps) {
  const { data, error, isPending, refetch } = usePhotoCollage({
    sku_id: skuId,
    wave_id: waveId,
    ...(regionId ? { region_id: regionId } : {}),
  });
  if (isPending) return <RowsSkeleton size="card" />;
  if (error)
    return <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;
  return <CollageBody collage={data} />;
}
