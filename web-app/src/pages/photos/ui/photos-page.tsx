import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Banner, EmptyState, appIcons } from "@pm/ui";
import { paths } from "@/app/routes";
import { useTaskPhotos } from "@/entities/photo";
import { useOnline } from "@/shared/lib/network";
import { ActionBar } from "@/widgets/action-bar";
import { PhotoItem } from "./photo-item";

/**
 * «Фото визита» (макет PhotoUpload, WA-4.04/4.05): фото маркета на телефоне и как идёт отправка.
 * Без связи фото ждут в очереди и уйдут сами, когда появится сеть.
 */
export function PhotosPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { taskId = "" } = useParams();
  const photos = useTaskPhotos(taskId);
  const online = useOnline();

  return (
    <main className="flex min-h-dvh flex-col bg-surface-1">
      <div className="flex flex-1 flex-col gap-3 px-4 pt-2 pb-4">
        <h1 className="text-app-title">{t("app.photo.list_title")}</h1>
        {online ? null : (
          <Banner variant="offline" title={t("app.photo.offline_title")}>
            {t("app.photo.offline_text")}
          </Banner>
        )}
        {photos?.length === 0 ? (
          <EmptyState icon={appIcons.photo} title={t("app.photo.empty")} />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {(photos ?? []).map((photo) => (
              <PhotoItem key={photo.clientPhotoId} photo={photo} />
            ))}
          </ul>
        )}
      </div>
      <ActionBar
        secondary={{
          label: t("app.photo.more"),
          icon: appIcons.camera,
          onClick: () => void navigate(paths.photoNew(taskId)),
        }}
        primary={{
          label: t("app.photo.done"),
          onClick: () => void navigate(paths.skuList(taskId), { replace: true }),
        }}
      />
    </main>
  );
}
