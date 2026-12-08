import { requireData } from "../client";
import type { DownloadedFile } from "../types-baskets";

/** Тело multipart/form-data из файла и текстовых полей; пустые поля не отправляются. */
export function buildFormData(
  file: File,
  fields: Readonly<Record<string, string | undefined>> = {},
): FormData {
  const form = new FormData();
  form.append("file", file);
  for (const [name, value] of Object.entries(fields)) {
    if (value !== undefined && value !== "") form.append(name, value);
  }
  return form;
}

/**
 * Для `openapi-fetch`: схема типизирует файл как `string`, а в запрос уходит `FormData`.
 * `bodySerializer` подменяет сериализацию тела, заголовок `Content-Type` с границей ставит браузер.
 */
export function formDataSerializer(form: FormData): () => FormData {
  return () => form;
}

const FILE_NAME_STAR = /filename\*\s*=\s*UTF-8''([^;]+)/i;
const FILE_NAME_PLAIN = /filename\s*=\s*"?([^";]+)"?/i;

/** Имя файла из `Content-Disposition`; `null`, если заголовка нет или имя не разобрать. */
export function fileNameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const encoded = FILE_NAME_STAR.exec(header)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      return null;
    }
  }
  return FILE_NAME_PLAIN.exec(header)?.[1]?.trim() ?? null;
}

/** Скачанный файл (`parseAs: "blob"`): тело и имя из `Content-Disposition`, иначе запасное имя. */
export function downloadedFile(
  result: { data?: Blob; response: Response },
  fallbackName: string,
): DownloadedFile {
  return {
    blob: requireData(result),
    fileName:
      fileNameFromDisposition(result.response.headers.get("content-disposition")) ?? fallbackName,
  };
}
