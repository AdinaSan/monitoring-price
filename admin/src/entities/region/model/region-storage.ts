import { REGION_STORAGE_KEY } from "@/shared/config/region";

export function readStoredRegion(): string | null {
  try {
    return localStorage.getItem(REGION_STORAGE_KEY);
  } catch {
    return null; // хранилище недоступно (приватный режим, запрет cookies)
  }
}

export function writeStoredRegion(value: string): void {
  try {
    localStorage.setItem(REGION_STORAGE_KEY, value);
  } catch {
    // без хранилища регион остаётся только в адресе
  }
}
