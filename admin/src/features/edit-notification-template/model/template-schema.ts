import type { TFunction } from "i18next";
import { z } from "zod";
import {
  TEMPLATE_FIELD_GROUPS,
  TEMPLATE_LANGUAGES,
  type TemplateField,
  type TemplateFieldGroup,
  type TemplateLanguage,
} from "@/entities/notification-template";
import type {
  LocalizedText,
  NotificationTemplate,
  UpdateNotificationTemplateRequest,
} from "@/shared/api";

/** Пределы бэкенда: текст — 4096 символов, тема письма — 200, подпись кнопки — 64. */
export const BODY_MAX = 4096;
export const SUBJECT_MAX = 200;
export const BUTTON_MAX = 64;

export type TemplateFormValues = Record<TemplateField, string>;

const EMPTY_TEXT: LocalizedText = { ru: "", uz: "", en: "" };

/** Схема формы: текст обязателен всегда; тема и кнопка — только если они есть у шаблона. */
export function templateSchema(t: TFunction, template: NotificationTemplate) {
  const required = (max: number) =>
    z
      .string()
      .max(max, t("notif_templates.err_too_long", { max }))
      .refine((value) => value.trim() !== "", t("notif_templates.err_required"));
  const optional = (max: number) => z.string().max(max, t("notif_templates.err_too_long", { max }));
  const subject = template.subject ? required(SUBJECT_MAX) : optional(SUBJECT_MAX);
  const button = template.button ? required(BUTTON_MAX) : optional(BUTTON_MAX);
  return z.object({
    subject_ru: subject,
    subject_uz: subject,
    subject_en: subject,
    body_ru: required(BODY_MAX),
    body_uz: required(BODY_MAX),
    body_en: required(BODY_MAX),
    button_ru: button,
    button_uz: button,
    button_en: button,
  });
}

function textOf(text: LocalizedText | null, language: TemplateLanguage): string {
  return (text ?? EMPTY_TEXT)[language];
}

export function templateToValues(template: NotificationTemplate): TemplateFormValues {
  return {
    subject_ru: textOf(template.subject, "ru"),
    subject_uz: textOf(template.subject, "uz"),
    subject_en: textOf(template.subject, "en"),
    body_ru: template.body.ru,
    body_uz: template.body.uz,
    body_en: template.body.en,
    button_ru: textOf(template.button, "ru"),
    button_uz: textOf(template.button, "uz"),
    button_en: textOf(template.button, "en"),
  };
}

function localized(values: TemplateFormValues, group: TemplateFieldGroup): LocalizedText {
  return {
    ru: values[`${group}_ru`],
    uz: values[`${group}_uz`],
    en: values[`${group}_en`],
  };
}

/** Тело `PATCH`: тема и кнопка уходят, только если они есть у события. */
export function valuesToRequest(
  values: TemplateFormValues,
  template: NotificationTemplate,
): UpdateNotificationTemplateRequest {
  return {
    body: localized(values, "body"),
    ...(template.subject ? { subject: localized(values, "subject") } : {}),
    ...(template.button ? { button: localized(values, "button") } : {}),
  };
}

/** Языки, в полях которых есть ошибки, в порядке показа. */
export function errorLanguages(
  errors: Partial<Record<TemplateField, unknown>>,
): TemplateLanguage[] {
  return TEMPLATE_LANGUAGES.filter((language) =>
    TEMPLATE_FIELD_GROUPS.some((group) => errors[`${group}_${language}`]),
  );
}

/** Первый язык с ошибкой — на него переключается форма. */
export function firstErrorLanguage(
  errors: Partial<Record<TemplateField, unknown>>,
): TemplateLanguage | null {
  return errorLanguages(errors)[0] ?? null;
}
