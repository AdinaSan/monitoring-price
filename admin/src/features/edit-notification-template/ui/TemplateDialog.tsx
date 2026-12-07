import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, LangSwitch, toast, type LangOption } from "@pm/ui";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  mapTemplateError,
  TEMPLATE_FIELDS,
  TEMPLATE_LANGUAGES,
  useUpdateTemplate,
  type TemplateField,
  type TemplateLanguage,
} from "@/entities/notification-template";
import type { NotificationTemplate } from "@/shared/api";
import { LOCALE_OPTIONS } from "@/shared/config/locales";
import { useLocale } from "@/shared/i18n";
import { FormDialog } from "@/shared/ui";
import { insertAt, placeholderOf } from "../model/insert-at-cursor";
import {
  errorLanguages,
  firstErrorLanguage,
  templateSchema,
  templateToValues,
  valuesToRequest,
  type TemplateFormValues,
} from "../model/template-schema";
import { LanguageFields, type TextElement } from "./LanguageFields";
import { VariableChips } from "./VariableChips";

const FORM_ID = "notification-template-form";

interface ActiveField {
  name: TemplateField;
  element: TextElement;
}

interface TemplateDialogProps {
  template: NotificationTemplate;
  onClose: () => void;
}

/**
 * Изменение текста уведомления: текст (и тема письма, подпись кнопки, если они есть у события) на трёх языках,
 * переменные чипами. Ошибки сервера (422) показываются под полями, форма переключается на язык с первой ошибкой.
 */
export function TemplateDialog({ template, onClose }: TemplateDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const update = useUpdateTemplate(template.channel);
  const schema = useMemo(() => templateSchema(t, template), [t, template]);
  const [language, setLanguage] = useState<TemplateLanguage>(locale);
  const [rootError, setRootError] = useState<string | null>(null);
  const [active, setActive] = useState<ActiveField | null>(null);
  const { register, handleSubmit, setError, setValue, getValues, formState } =
    useForm<TemplateFormValues>({
      resolver: zodResolver(schema),
      defaultValues: templateToValues(template),
    });
  const { errors } = formState;

  const switchTo = (next: TemplateLanguage) => {
    setActive(null); // поле скрытого языка курсор принимать не может
    setLanguage(next);
  };
  const showFirstError = (fieldErrors: Partial<Record<TemplateField, unknown>>) => {
    const target = firstErrorLanguage(fieldErrors);
    if (target) switchTo(target);
  };

  const insertVariable = (variable: string) => {
    const target = active;
    const name: TemplateField = target?.name ?? `body_${language}`;
    const current = getValues(name);
    const start = target?.element.selectionStart ?? current.length;
    const end = target?.element.selectionEnd ?? start;
    const next = insertAt(current, start, end, placeholderOf(variable));
    setValue(name, next.value, { shouldDirty: true });
    const element = target?.element;
    if (element) {
      requestAnimationFrame(() => {
        element.focus();
        element.setSelectionRange(next.caret, next.caret);
      });
    }
  };

  const submit = handleSubmit(
    async (values) => {
      setRootError(null);
      try {
        await update.mutateAsync({
          event: template.event,
          body: valuesToRequest(values, template),
        });
      } catch (error) {
        const mapped = mapTemplateError(error, locale, t);
        for (const field of TEMPLATE_FIELDS) {
          const message = mapped.fields[field];
          if (message) setError(field, { type: "server", message });
        }
        showFirstError(mapped.fields);
        setRootError(mapped.root);
        return;
      }
      toast.success(t("notif_templates.saved"));
      onClose();
    },
    (invalid) => showFirstError(invalid),
  );

  const options: LangOption<TemplateLanguage>[] = LOCALE_OPTIONS.map((option) => {
    return errorLanguages(errors).includes(option.value)
      ? {
          ...option,
          label: `${option.label} •`,
          ariaLabel: `${option.ariaLabel ?? option.label}: ${t("notif_templates.lang_has_errors")}`,
        }
      : option;
  });

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("notif_templates.edit_title", {
        name: t(`notif_templates.events.${template.event}.name`),
      })}
      description={t("notif_templates.edit_description")}
      formId={FORM_ID}
      submitLabel={t("actions.save")}
      pending={update.isPending}
      size="lg"
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <LangSwitch
          aria-label={t("notif_templates.message_language")}
          options={options}
          value={language}
          onValueChange={switchTo}
        />
        {TEMPLATE_LANGUAGES.map((item) => (
          <div key={item} hidden={item !== language} className="flex flex-col gap-4">
            <LanguageFields
              language={item}
              hasSubject={template.subject !== null}
              hasButton={template.button !== null}
              register={register}
              errors={errors}
              onFieldFocus={(name, element) => setActive({ name, element })}
            />
          </div>
        ))}
        <VariableChips variables={template.variables} onInsert={insertVariable} />
      </form>
    </FormDialog>
  );
}
