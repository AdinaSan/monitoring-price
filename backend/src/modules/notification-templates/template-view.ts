import type { LocalizedText, TemplateDefault } from './defaults';
import type { NotificationTemplate } from './dto/notification-template.dto';
import type {
  TemplateOverride,
  TemplateRecord,
} from './notification-templates.repository';

type SavedText = { [K in keyof LocalizedText]: string | null };

/** Поля шаблона, которые меняет офис. */
export type TemplateEditable = Pick<
  NotificationTemplate,
  'is_enabled' | 'subject' | 'body' | 'button'
>;

function localized(saved: SavedText, fallback: LocalizedText): LocalizedText {
  return {
    ru: saved.ru ?? fallback.ru,
    uz: saved.uz ?? fallback.uz,
    en: saved.en ?? fallback.en,
  };
}

function optional(
  saved: SavedText,
  fallback: LocalizedText | null,
): LocalizedText | null {
  return fallback === null ? null : localized(saved, fallback);
}

/** Действующий шаблон: правки офиса поверх текста по умолчанию. */
export function templateView(
  def: TemplateDefault,
  channel: NotificationTemplate['channel'],
  row: TemplateRecord | undefined,
): NotificationTemplate {
  return {
    event: def.event,
    channel,
    is_enabled: def.canDisable ? (row?.isEnabled ?? true) : true,
    can_disable: def.canDisable,
    is_customized: row !== undefined && isCustomized(row),
    variables: [...def.variables],
    subject: optional(
      {
        ru: row?.subjectRu ?? null,
        uz: row?.subjectUz ?? null,
        en: row?.subjectEn ?? null,
      },
      def.subject,
    ),
    body: localized(
      {
        ru: row?.bodyRu ?? null,
        uz: row?.bodyUz ?? null,
        en: row?.bodyEn ?? null,
      },
      def.body,
    ),
    button: optional(
      {
        ru: row?.buttonRu ?? null,
        uz: row?.buttonUz ?? null,
        en: row?.buttonEn ?? null,
      },
      def.button,
    ),
    updated_at: row?.updatedAt.toISOString() ?? null,
  };
}

function isCustomized(row: TemplateOverride): boolean {
  return [
    row.subjectRu,
    row.subjectUz,
    row.subjectEn,
    row.bodyRu,
    row.bodyUz,
    row.bodyEn,
    row.buttonRu,
    row.buttonUz,
    row.buttonEn,
  ].some((value) => value !== null);
}

/** Текст, совпавший с текстом по умолчанию, хранится как null («по умолчанию»). */
function stored(
  value: LocalizedText | null,
  fallback: LocalizedText | null,
): SavedText {
  const keep = (key: keyof LocalizedText): string | null =>
    value === null || fallback === null || value[key] === fallback[key]
      ? null
      : value[key];
  return { ru: keep('ru'), uz: keep('uz'), en: keep('en') };
}

/** Что хранить в БД для действующего шаблона. */
export function overrideOf(
  def: TemplateDefault,
  view: TemplateEditable,
): TemplateOverride {
  const subject = stored(view.subject, def.subject);
  const body = stored(view.body, def.body);
  const button = stored(view.button, def.button);
  return {
    isEnabled: view.is_enabled,
    subjectRu: subject.ru,
    subjectUz: subject.uz,
    subjectEn: subject.en,
    bodyRu: body.ru,
    bodyUz: body.uz,
    bodyEn: body.en,
    buttonRu: button.ru,
    buttonUz: button.uz,
    buttonEn: button.en,
  };
}
