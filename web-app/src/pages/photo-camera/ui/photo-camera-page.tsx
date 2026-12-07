import { useRef, useState, type ChangeEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Banner, Button, EmptyState, appIcons } from "@pm/ui";
import { paths } from "@/app/routes";
import { addDraftPhoto, queuePhoto } from "@/entities/photo";
import { findRow, useTaskRows } from "@/entities/sku";
import { compressImage } from "@/shared/lib/image";

const ACCEPT_IMAGES = "image/*";
const REAR_CAMERA = "environment";

/**
 * Фото (макеты PhotoCamera, PhotoFromCard; WA-4.04): системная камера телефона или галерея. Снимок
 * сжимается на телефоне до ~1600 px и попадает в очередь. Из карточки (`?row=`) фото сразу
 * привязывается к этой строке и уходит в отправку; из списка — экран «Что видно на фото?».
 */
export function PhotoCameraPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { taskId = "" } = useParams();
  const [search] = useSearchParams();
  const rowId = search.get("row");
  const rows = useTaskRows(taskId);
  const row = rowId === null ? undefined : findRow(rows.data, rowId);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setFailed(false);
    try {
      const blob = await compressImage(file);
      const photoId = await addDraftPhoto({ taskId, blob, rowIds: row ? [row.id] : [] });
      if (row) {
        await queuePhoto(photoId, [row.id]);
        void navigate(-1);
      } else {
        void navigate(paths.photoTag(taskId, photoId), { replace: true });
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col bg-surface-1 pb-safe">
      <EmptyState
        className="my-auto"
        icon={appIcons.camera}
        title={row ? t("app.photo.for_sku", { name: row.sku.name }) : t("app.photo.title")}
        description={row ? t("app.photo.hint_card") : t("app.photo.hint")}
      />
      {failed ? (
        <Banner variant="error" className="mx-4">
          {t("app.photo.read_failed")}
        </Banner>
      ) : null}
      <div className="flex flex-col gap-2 p-4">
        <Button size="lg" loading={busy} onClick={() => camera.current?.click()}>
          {t("app.photo.shutter")}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          disabled={busy}
          onClick={() => gallery.current?.click()}
        >
          {t("app.photo.gallery")}
        </Button>
      </div>
      <input
        ref={camera}
        type="file"
        accept={ACCEPT_IMAGES}
        capture={REAR_CAMERA}
        hidden
        onChange={(event) => void onFile(event)}
      />
      <input
        ref={gallery}
        type="file"
        accept={ACCEPT_IMAGES}
        hidden
        onChange={(event) => void onFile(event)}
      />
    </main>
  );
}
