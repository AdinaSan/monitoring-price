import { describe, expect, it } from "bun:test";
import {
  DEFAULT_LOCALE,
  LOCALES,
  mapTelegramLanguage,
  parseLocale,
  TELEGRAM_LANGUAGE_TO_LOCALE,
} from "./locale";

describe("mapTelegramLanguage", () => {
  it.each([
    ["uz", "uz"],
    ["ru", "ru"],
    ["en", "en"],
    ["en-US", "en"],
    ["UZ", "uz"],
    ["pt_BR", "ru"],
  ])("%s → %s", (code, expected) => {
    expect(mapTelegramLanguage(code)).toBe(expected);
  });

  it("языки СНГ без собственного перевода → русский", () => {
    for (const code of ["kk", "ky", "tg", "tk", "uk", "be", "az", "hy", "ka"]) {
      expect(mapTelegramLanguage(code)).toBe("ru");
    }
  });

  it("неизвестный, пустой и отсутствующий код → русский", () => {
    expect(mapTelegramLanguage("de")).toBe("ru");
    expect(mapTelegramLanguage("")).toBe("ru");
    expect(mapTelegramLanguage(undefined)).toBe("ru");
    expect(mapTelegramLanguage(null)).toBe("ru");
  });

  it("таблица содержит только языки системы", () => {
    for (const locale of Object.values(TELEGRAM_LANGUAGE_TO_LOCALE)) {
      expect(parseLocale(locale)).toBe(locale);
    }
  });
});

describe("parseLocale", () => {
  it("принимает ru | uz | en и отвергает остальное", () => {
    expect(parseLocale("uz")).toBe("uz");
    expect(parseLocale("en-US")).toBeNull();
    expect(parseLocale("")).toBeNull();
    expect(parseLocale(null)).toBeNull();
  });

  it("LOCALES и DEFAULT_LOCALE согласованы", () => {
    expect(LOCALES).toContain(DEFAULT_LOCALE);
  });
});
