import { appIcons, Button, EmptyState } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { fromFeedItem, PhotoViewer } from "@/features/photo-viewer";
import type { PhotoFeedPage } from "@/shared/api";
import { ListPagination } from "@/shared/ui";
import { PhotoCard } from "./PhotoCard";

interface PhotoGridProps {
  data: PhotoFeedPage;
  isFiltered: boolean;
  isFetching: boolean;
  onReset: () => void;
  onPage: (page: number) => void;
}

/** Сетка фото (Photos «Все фото»): «Найдено N», карточки, постраничный вывод, просмотр листает фото страницы. */
export function PhotoGrid({ data, isFiltered, isFetching, onReset, onPage }: PhotoGridProps) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState<number | null>(null);

  if (data.items.length === 0) {
    return isFiltered ? (
      <EmptyState
        icon={appIcons.searchEmpty}
        title={t("photos_screen.empty_filtered_title")}
        description={t("photos_screen.empty_filtered_text")}
        actions={
          <Button variant="secondary" onClick={onReset}>
            {t("photos_screen.reset")}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={appIcons.photo}
        title={t("photos_screen.empty_title")}
        description={t("photos_screen.empty_text")}
      />
    );
  }
  return (
    <div aria-busy={isFetching} className="flex flex-col gap-4">
      <p className="text-body text-text-secondary tnum">
        {t("photos_screen.count", { count: data.meta.total })}
      </p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
        {data.items.map((photo, index) => (
          <li key={photo.id}>
            <PhotoCard photo={photo} onOpen={() => setOpened(index)} />
          </li>
        ))}
      </ul>
      <ListPagination meta={data.meta} onPage={onPage} />
      <p className="text-label text-text-secondary">{t("photos_screen.note")}</p>
      {opened !== null ? (
        <PhotoViewer
          photos={data.items.map(fromFeedItem)}
          index={opened}
          onIndexChange={setOpened}
          onClose={() => setOpened(null)}
        />
      ) : null}
    </div>
  );
}
