/** Запасной способ копирования, когда Clipboard API недоступен (http, старые браузеры, WebView). */
function copyWithSelection(text: string): boolean {
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.append(field);
  field.select();
  try {
    // Запасной путь для небезопасного контекста: другого способа копирования без Clipboard API нет.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

/** Копирует текст в буфер: Clipboard API, а без него — выделение скрытого поля. `false` — не удалось. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if ("clipboard" in navigator) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // нет разрешения или небезопасный контекст — пробуем запасной способ
  }
  return copyWithSelection(text);
}
