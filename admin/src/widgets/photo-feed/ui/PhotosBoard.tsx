import { appIcons, EmptyState, Segment } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { usePhotos } from "@/entities/photo";
import { useReviewWaves } from "@/entities/review";
import { PageTitle, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { PHOTO_VIEWS, usePhotoFilters, type PhotoView } from "../model/use-photo-filters";
import { PhotoCollage } from "./PhotoCollage";
import { PhotoFilters } from "./PhotoFilters";
import { PhotoGrid } from "./PhotoGrid";

/** Лента «Все фото»: запрос по фильтрам, четыре состояния (скелет, ошибка, пусто, данные). */
function FeedView({ filters }: { filters: ReturnType<typeof usePhotoFilters> }) {
  const { data, error, isPending, isFetching, refetch } = usePhotos(filters.query);
  if (isPending) return <RowsSkeleton size="card" />;
  if (error)
    return <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;
  return (
    <PhotoGrid
      data={data}
      isFiltered={filters.isFiltered}
      isFetching={isFetching}
      onReset={filters.reset}
      onPage={filters.setPage}
    />
  );
}

/**
 * «Фото» (Photos и PhotosSku, AD-5.07): вид «Все фото» — лента с фильтрами и просмотром во весь экран;
 * вид «Один товар» — коллаж одного SKU по маркетам волны. Вид и фильтры хранятся в адресе, регион — в шапке.
 */
export function PhotosBoard() {
  const { t } = useTranslation();
  const filters = usePhotoFilters();
  const waves = useReviewWaves();
  const { view, values, regionId } = filters;
  /** В виде «Один товар» волна обязательна: без выбора берём самую свежую. */
  const waveId = values.wave || (view === "sku" ? (waves.data?.items[0]?.id ?? "") : "");

  const viewOptions = PHOTO_VIEWS.map((value) => ({
    value,
    label: t(value === "grid" ? "photos_screen.view_all" : "photos_screen.view_sku"),
  }));

  let content;
  if (view === "grid") {
    content = <FeedView filters={filters} />;
  } else if (values.sku === "" || waveId === "") {
    content = (
      <EmptyState
        icon={appIcons.photo}
        title={t("photos_screen.sku_pick_title")}
        description={t("photos_screen.sku_pick_text")}
      />
    );
  } else {
    content = <PhotoCollage skuId={values.sku} waveId={waveId} regionId={regionId} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <PageTitle className="flex-1 basis-60">{t("nav.photos")}</PageTitle>
        <Segment<PhotoView>
          aria-label={t("photos_screen.view_label")}
          options={viewOptions}
          value={view}
          onValueChange={filters.setView}
        />
      </div>
      <PhotoFilters
        view={view}
        waveId={waveId}
        values={values}
        regionId={regionId}
        onChange={filters.update}
      />
      {content}
    </div>
  );
}
