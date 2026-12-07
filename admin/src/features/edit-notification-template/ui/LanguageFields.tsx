import { Field, Input, Textarea } from "@pm/ui";
import type { FocusEvent } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { TemplateField, TemplateLanguage } from "@/entities/notification-template";
import type { TemplateFormValues } from "../model/template-schema";

export type TextElement = HTMLInputElement | HTMLTextAreaElement;

interface LanguageFieldsProps {
  language: TemplateLanguage;
  hasSubject: boolean;
  hasButton: boolean;
  register: UseFormRegister<TemplateFormValues>;
  errors: FieldErrors<TemplateFormValues>;
  onFieldFocus: (name: TemplateField, element: TextElement) => void;
}

const BODY_ROWS = 6;

/** Поля шаблона на одном языке: тема письма (если есть), текст, подпись кнопки (если есть). */
export function LanguageFields({
  language,
  hasSubject,
  hasButton,
  register,
  errors,
  onFieldFocus,
}: LanguageFieldsProps) {
  const { t } = useTranslation();
  const code = language.toUpperCase();
  const subject: TemplateField = `subject_${language}`;
  const body: TemplateField = `body_${language}`;
  const button: TemplateField = `button_${language}`;
  const focus = (name: TemplateField) => (event: FocusEvent<TextElement>) =>
    onFieldFocus(name, event.currentTarget);
  return (
    <>
      {hasSubject ? (
        <Field
          label={t("notif_templates.f_subject", { language: code })}
          error={errors[subject]?.message}
        >
          <Input autoComplete="off" {...register(subject)} onFocus={focus(subject)} />
        </Field>
      ) : null}
      <Field label={t("notif_templates.f_body", { language: code })} error={errors[body]?.message}>
        <Textarea rows={BODY_ROWS} {...register(body)} onFocus={focus(body)} />
      </Field>
      {hasButton ? (
        <Field
          label={t("notif_templates.f_button", { language: code })}
          error={errors[button]?.message}
        >
          <Input autoComplete="off" {...register(button)} onFocus={focus(button)} />
        </Field>
      ) : null}
    </>
  );
}
