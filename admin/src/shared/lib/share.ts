export interface ShareContent {
  title: string;
  text: string;
  url: string;
}

/** Web Share API доступен (телефоны, часть десктопных браузеров); иначе кнопку «Поделиться» не показываем. */
export function canShare(): boolean {
  return typeof navigator.share === "function";
}

/** Открывает системное окно «Поделиться». Отмена пользователем — не ошибка: возвращает `false`. */
export async function shareContent(content: ShareContent): Promise<boolean> {
  try {
    await navigator.share(content);
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return false;
    throw error;
  }
}
