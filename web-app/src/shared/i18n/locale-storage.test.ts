import { beforeEach, describe, expect, it, vi } from "vitest";

const cloud = vi.hoisted(() => ({
  readCloudItem: vi.fn<(key: string) => Promise<string | null>>(),
  writeCloudItem: vi.fn<(key: string, value: string) => Promise<boolean>>(),
}));
vi.mock("@/shared/lib/telegram", () => cloud);

import { LOCALE_STORAGE_KEY } from "@pm/i18n";
import { persistLocale, readStoredLocale } from "./locale-storage";
import { resolveInitialLocale } from "./resolve-locale";

beforeEach(() => {
  localStorage.clear();
  cloud.readCloudItem.mockResolvedValue(null);
  cloud.writeCloudItem.mockResolvedValue(true);
});

describe("readStoredLocale", () => {
  it("сначала берёт CloudStorage", async () => {
    cloud.readCloudItem.mockResolvedValue("uz");
    localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    expect(await readStoredLocale()).toBe("uz");
    expect(cloud.readCloudItem).toHaveBeenCalledWith(LOCALE_STORAGE_KEY);
  });

  it("без CloudStorage берёт localStorage", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    expect(await readStoredLocale()).toBe("en");
  });

  it("игнорирует значение, которое не язык системы", async () => {
    cloud.readCloudItem.mockResolvedValue("de");
    localStorage.setItem(LOCALE_STORAGE_KEY, "xx");
    expect(await readStoredLocale()).toBeNull();
  });

  it("не падает, если localStorage недоступен", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(await readStoredLocale()).toBeNull();
  });
});

describe("persistLocale", () => {
  it("пишет в localStorage и в CloudStorage", async () => {
    await persistLocale("uz");
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("uz");
    expect(cloud.writeCloudItem).toHaveBeenCalledWith(LOCALE_STORAGE_KEY, "uz");
  });

  it("не падает, если localStorage недоступен, и всё равно пишет в CloudStorage", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    await expect(persistLocale("en")).resolves.toBeUndefined();
    expect(cloud.writeCloudItem).toHaveBeenCalledWith(LOCALE_STORAGE_KEY, "en");
  });
});

describe("resolveInitialLocale", () => {
  it("сохранённый выбор важнее языка Telegram", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    expect(await resolveInitialLocale({ telegramLanguageCode: "uz" })).toBe("en");
  });

  it("без сохранённого выбора — язык Telegram", async () => {
    expect(await resolveInitialLocale({ telegramLanguageCode: "uz" })).toBe("uz");
  });

  it("без всего — русский", async () => {
    expect(await resolveInitialLocale({ telegramLanguageCode: undefined })).toBe("ru");
  });

  it("язык профиля с сервера важнее локального выбора", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    expect(await resolveInitialLocale({ telegramLanguageCode: "ru", profileLocale: "uz" })).toBe(
      "uz",
    );
  });
});
