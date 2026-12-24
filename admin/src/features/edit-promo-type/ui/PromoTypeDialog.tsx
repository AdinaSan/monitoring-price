import { zodResolver } from "@hookform/resolvers/zod";
import {
  Banner,
  ChoiceCheckbox,
  ChoiceGroup,
  ChoiceList,
  Field,
  Input,
  Switch,
  toast,
  type ChoiceOption,
} from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useCreatePromoType, useUpdatePromoType } from "@/entities/system-setting";
import { mapFormError, PROMO_INDEX_RULES, PROMO_INPUT_FIELDS, type PromoType } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { FormDialog, MoreFields } from "@/shared/ui";
import {
  EMPTY_PROMO,
  PROMO_FIELDS,
  promoSchema,
  promoToBody,
  promoToRequest,
  promoToValues,
  type PromoFormValues,
} from "../model/promo-schema";

const FORM_ID = "promo-type-form";

type PromoField = (typeof PROMO_FIELDS)[number];

function isPromoField(value: string): value is PromoField {
  return PROMO_FIELDS.some((field) => field === value);
}

interface PromoTypeDialogProps {
  /** `null` — новый тип. */
  type: PromoType | null;
  onClose: () => void;
}

/**
 * Тип промо: названия RU/UZ/EN, правило учёта в индексе (с пояснением), поля ввода оператора.
 * Механика N+M, код и видимость нового типа — по ссылкам: нужны редко. Код потом не меняется.
 */
export function PromoTypeDialog({ type, onClose }: PromoTypeDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const create = useCreatePromoType();
  const update = useUpdatePromoType();
  const schema = useMemo(() => promoSchema(t), [t]);
  const [rootError, setRootError] = useState<string | null>(null);
  const { register, control, handleSubmit, setError, formState } = useForm<PromoFormValues>({
    resolver: zodResolver(schema),
    defaultValues: type ? promoToValues(type) : EMPTY_PROMO,
  });
  const { errors } = formState;
  const pending = create.isPending || update.isPending;

  const rules: ChoiceOption<PromoType["index_rule"]>[] = PROMO_INDEX_RULES.map((rule) => ({
    value: rule,
    label: t(`promo_types.rule_${rule}`),
    meta: t(`promo_types.rule_${rule}_hint`),
  }));

  const submit = handleSubmit(async (values) => {
    setRootError(null);
    try {
      if (type) await update.mutateAsync({ id: type.id, body: promoToBody(values) });
      else await create.mutateAsync(promoToRequest(values));
    } catch (error) {
      const mapped = mapFormError(error, locale, {
        isField: isPromoField,
        invalid: () => t("promo_types.invalid_field"),
        byCode: { CATALOG_CODE_TAKEN: { field: "code", message: t("promo_types.code_taken") } },
      });
      for (const field of PROMO_FIELDS) {
        const message = mapped.fields[field];
        if (message) setError(field, { type: "server", message });
      }
      setRootError(mapped.root);
      return;
    }
    toast.success(t("promo_types.saved"));
    onClose();
  });

  const visibleField = (
    <Controller
      control={control}
      name="is_visible"
      render={({ field }) => (
        <label className="flex min-h-tap items-center justify-between gap-3 text-body">
          <span>
            {t("promo_types.f_visible")}
            <span className="block text-label text-text-secondary">
              {t("promo_types.f_visible_hint")}
            </span>
          </span>
          <Switch checked={field.value} onCheckedChange={field.onChange} />
        </label>
      )}
    />
  );

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={type ? t("promo_types.edit_title") : t("promo_types.create_title")}
      formId={FORM_ID}
      submitLabel={t("actions.save")}
      pending={pending}
      size="lg"
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <Field label={t("promo_types.f_name_ru")} error={errors.name_ru?.message}>
          <Input autoComplete="off" {...register("name_ru")} />
        </Field>
        <Field label={t("promo_types.f_name_uz")} error={errors.name_uz?.message}>
          <Input autoComplete="off" {...register("name_uz")} />
        </Field>
        <Field label={t("promo_types.f_name_en")} error={errors.name_en?.message}>
          <Input autoComplete="off" {...register("name_en")} />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-label text-text-secondary">
            {t("promo_types.f_index_rule")}
          </legend>
          <Controller
            control={control}
            name="index_rule"
            render={({ field }) => (
              <ChoiceGroup
                aria-label={t("promo_types.f_index_rule")}
                options={rules}
                value={field.value}
                onValueChange={field.onChange}
              />
            )}
          />
        </fieldset>
        <MoreFields
          label={t("promo_types.bundle_link")}
          filled={Boolean(type?.paid_qty)}
          invalid={Boolean(errors.paid_qty ?? errors.free_qty)}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("promo_types.f_paid_qty")} error={errors.paid_qty?.message}>
              <Input inputMode="numeric" autoComplete="off" {...register("paid_qty")} />
            </Field>
            <Field label={t("promo_types.f_free_qty")} error={errors.free_qty?.message}>
              <Input inputMode="numeric" autoComplete="off" {...register("free_qty")} />
            </Field>
          </div>
          <p className="-mt-2 text-label text-text-secondary">{t("promo_types.bundle_hint")}</p>
        </MoreFields>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-label text-text-secondary">
            {t("promo_types.f_input_fields")}
          </legend>
          <Controller
            control={control}
            name="input_fields"
            render={({ field }) => (
              <ChoiceList aria-label={t("promo_types.f_input_fields")}>
                {PROMO_INPUT_FIELDS.map((item) => (
                  <ChoiceCheckbox
                    key={item}
                    label={t(`promo_types.field_${item}`)}
                    checked={field.value.includes(item)}
                    onCheckedChange={(checked) =>
                      field.onChange(
                        checked === true
                          ? [...field.value, item]
                          : field.value.filter((v) => v !== item),
                      )
                    }
                  />
                ))}
              </ChoiceList>
            )}
          />
        </fieldset>
        {type ? (
          visibleField
        ) : (
          <MoreFields label={t("promo_types.more")} filled={false} invalid={Boolean(errors.code)}>
            <Field
              label={t("promo_types.f_code")}
              hint={t("promo_types.f_code_hint")}
              error={errors.code?.message}
            >
              <Input autoComplete="off" autoCapitalize="none" {...register("code")} />
            </Field>
            {visibleField}
          </MoreFields>
        )}
      </form>
    </FormDialog>
  );
}
