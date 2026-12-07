import { ApiError } from "@pm/api-client";
import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { fieldOfPath, mapTemplateError } from "./template-errors";
import { isSampleVariable, renderTemplate } from "./render-template";

function validationFailed(fields: { path: string; code: string }[]): ApiError {
  return new ApiError({
    status: 422,
    requestId: null,
    body: {
      code: "VALIDATION_FAILED",
      message_ru: "Данные не прошли проверку.",
      message_uz: "uz",
      message_en: "en",
      details: { fields: fields.map((item) => ({ ...item, message: "" })) },
    },
  });
}

describe("renderTemplate", () => {
  const values: Record<string, string> = { store: "Сеть Б", rows: "2 строки" };
  const resolve = (name: string) => values[name] ?? null;

  it("подставляет известные переменные, в том числе с пробелами в скобках", () => {
    expect(renderTemplate("«{{store}}»: {{ rows }}", resolve)).toBe("«Сеть Б»: 2 строки");
  });

  it("неизвестную переменную оставляет как есть", () => {
    expect(renderTemplate("{{foo}} и {{store}}", resolve)).toBe("{{foo}} и Сеть Б");
  });

  it("isSampleVariable узнаёт переменные с примерами", () => {
    expect(isSampleVariable("deadline")).toBe(true);
    expect(isSampleVariable("foo")).toBe(false);
  });
});

describe("mapTemplateError", () => {
  const t = i18n.t.bind(i18n);

  it("path body.uz привязывается к полю body_uz, код даёт переведённый текст", () => {
    expect(fieldOfPath("body.uz")).toBe("body_uz");
    const mapped = mapTemplateError(
      validationFailed([{ path: "body.uz", code: "unknown_variable" }]),
      "ru",
      t,
    );
    expect(mapped.fields).toEqual({ body_uz: t("notif_templates.err_unknown_variable") });
    expect(mapped.root).toBeNull();
  });

  it("malformed_placeholder в теме и кнопке — по своим полям", () => {
    const mapped = mapTemplateError(
      validationFailed([
        { path: "subject.en", code: "malformed_placeholder" },
        { path: "button.ru", code: "malformed_placeholder" },
      ]),
      "ru",
      t,
    );
    expect(Object.keys(mapped.fields).sort()).toEqual(["button_ru", "subject_en"]);
  });

  it("ошибки без поля формы (no_button, no_subject, not_disableable) идут общей строкой", () => {
    const mapped = mapTemplateError(
      validationFailed([
        { path: "button", code: "no_button" },
        { path: "is_enabled", code: "not_disableable" },
      ]),
      "ru",
      t,
    );
    expect(mapped.fields).toEqual({});
    expect(mapped.root).toContain(t("notif_templates.err_no_button"));
    expect(mapped.root).toContain(t("notif_templates.err_not_disableable"));
  });

  it("не 422 — сообщение сервера на языке интерфейса", () => {
    const error = new ApiError({
      status: 403,
      requestId: null,
      body: {
        code: "FORBIDDEN",
        message_ru: "Недостаточно прав",
        message_uz: "uz",
        message_en: "en",
        details: null,
      },
    });
    expect(mapTemplateError(error, "ru", t).root).toBe("Недостаточно прав");
  });
});
