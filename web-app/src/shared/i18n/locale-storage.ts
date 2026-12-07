import { LOCALE_STORAGE_KEY, parseLocale, type Locale } from "@pm/i18n";
import { readCloudItem, writeCloudItem } from "@/shared/lib/telegram";

function readLocal(): string | null {
  try {
    return localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeLocal(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Приватный режим или заблокированное хранилище: выбор живёт до перезапуска.
  }
}

/**
 * Сохранённый выбор языка. Порядок чтения: CloudStorage Telegram (общий для устройств пользователя),
 * затем localStorage. `null` — выбор не сохранён или значение не язык системы.
 */
export async function readStoredLocale(): Promise<Locale | null> {
  return parseLocale(await readCloudItem(LOCALE_STORAGE_KEY)) ?? parseLocale(readLocal());
}

/**
 * Сохраняет выбор: сначала localStorage (мгновенно, офлайн), затем CloudStorage, если доступен.
 * Ошибки хранилищ не пробрасываются — выбор языка не должен ломать интерфейс.
 */
export async function persistLocale(locale: Locale): Promise<void> {
  writeLocal(locale);
  await writeCloudItem(LOCALE_STORAGE_KEY, locale);
}
