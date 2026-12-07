import { cloudStorage } from "@telegram-apps/sdk-react";
import { CLOUD_STORAGE_TIMEOUT_MS } from "./constants";

const REQUEST_OPTIONS = { timeout: CLOUD_STORAGE_TIMEOUT_MS };

/**
 * Читает значение из Telegram CloudStorage. `null` — ключа нет, хранилище недоступно (вне Telegram,
 * версия клиента ниже 6.9) или запрос не уложился в таймаут.
 */
export async function readCloudItem(key: string): Promise<string | null> {
  try {
    if (!cloudStorage.isSupported() || !cloudStorage.getItem.isAvailable()) return null;
    const value = await cloudStorage.getItem(key, REQUEST_OPTIONS);
    return value === "" ? null : value;
  } catch {
    return null;
  }
}

/** Пишет значение в Telegram CloudStorage. `false` — запись не удалась или хранилище недоступно. */
export async function writeCloudItem(key: string, value: string): Promise<boolean> {
  try {
    if (!cloudStorage.isSupported() || !cloudStorage.setItem.isAvailable()) return false;
    await cloudStorage.setItem(key, value, REQUEST_OPTIONS);
    return true;
  } catch {
    return false;
  }
}
