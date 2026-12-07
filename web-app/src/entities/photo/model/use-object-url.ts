import { useEffect, useMemo } from "react";

/** Временная ссылка на файл с телефона для `<img>`; освобождается при смене файла и уходе с экрана. */
export function useObjectUrl(blob: Blob | null | undefined): string | undefined {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  useEffect(
    () => () => {
      if (url !== undefined) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}
