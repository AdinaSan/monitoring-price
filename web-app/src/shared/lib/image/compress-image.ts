import { PHOTO_JPEG_QUALITY, PHOTO_MAX_DIMENSION_PX } from "@/shared/config/constants";
import { fitInside } from "./fit-inside";

const JPEG = "image/jpeg";

/**
 * Сжатие снимка на телефоне (ТЗ §12: ~1600 px): поворот по EXIF (`imageOrientation: from-image`),
 * уменьшение длинной стороны, JPEG. Так фото быстрее уходит по мобильной сети и меньше весит в очереди.
 */
export async function compressImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const size = fitInside(bitmap.width, bitmap.height, PHOTO_MAX_DIMENSION_PX);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("Canvas 2D is not available");
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("JPEG encoding failed"))),
      JPEG,
      PHOTO_JPEG_QUALITY,
    );
  });
}
