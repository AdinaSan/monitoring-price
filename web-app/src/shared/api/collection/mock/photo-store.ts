import type { AppPhoto, AppRow } from "../../contracts/collection";
import type { PhotoUploadInput } from "../collection-api";

/**
 * Фото в dev-моке: ссылка — object URL самого файла, повтор с тем же `clientPhotoId` возвращает
 * то же фото (как сервер). Привязка к строкам — через `attach`.
 */
export class MockPhotoStore {
  private readonly byClientId = new Map<string, AppPhoto>();
  private counter = 0;

  upload(input: PhotoUploadInput): { photo: AppPhoto; isNew: boolean } {
    const known = this.byClientId.get(input.clientPhotoId);
    if (known) return { photo: known, isNew: false };
    this.counter += 1;
    const url = URL.createObjectURL(input.file);
    const photo: AppPhoto = {
      id: `mock-photo-${String(this.counter)}`,
      client_photo_id: input.clientPhotoId,
      row_ids: [...input.rowIds],
      url,
      thumb_url: url,
      width: null,
      height: null,
      taken_at: input.takenAt,
    };
    this.byClientId.set(input.clientPhotoId, photo);
    return { photo, isNew: true };
  }

  /** Строка с добавленным фото (если его ещё нет). */
  attach(row: AppRow, photo: AppPhoto): AppRow {
    if (row.photos.some((item) => item.id === photo.id)) return row;
    return {
      ...row,
      photos: [...row.photos, { id: photo.id, url: photo.url, thumb_url: photo.thumb_url }],
      photo_requested: false,
    };
  }
}
