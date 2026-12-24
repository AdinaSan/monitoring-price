import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { fileAnswer, pricesAnswer } from "./answers";

const { t } = i18n;

describe("Ответы в строках выгрузки", () => {
  it("регион не выбран — «все доступные», выбран — его название", () => {
    expect(pricesAnswer({ scope: "approved" }, null, t)).toBe(
      "Только утверждённые · Все доступные регионы",
    );
    expect(pricesAnswer({ scope: "draft" }, "г. Ташкент", t)).toBe(
      "Все внесённые — черновик · г. Ташкент",
    );
  });

  it("перечисляет только отмеченные листы; цены есть всегда", () => {
    expect(
      fileAnswer(
        { include_details: true, include_summary: true, photo_link_mode: "admin_only" },
        t,
      ),
    ).toBe("Цены, Детали, Сводка · фото — через вход в админку");
    expect(
      fileAnswer(
        { include_details: false, include_summary: false, photo_link_mode: "temporary" },
        t,
      ),
    ).toBe("Цены · фото — по временным ссылкам");
  });
});
