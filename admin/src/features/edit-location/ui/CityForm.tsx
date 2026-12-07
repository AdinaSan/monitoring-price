import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Button, Field, Input } from "@pm/ui";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { cityName, useCreateCity, useUpdateCity } from "@/entities/location";
import type { City } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useFormSave } from "./use-form-save";

const NAME_MAX = 120;
const FIELDS = ["name_ru", "name_uz", "name_en"] as const;

interface CityFormProps {
  regionId: string;
  city: City | null;
  onDone: () => void;
}

/** Город региона: русское название обязательно, узбекское и английское — по желанию (иначе подставится русское). */
export function CityForm({ regionId, city, onDone }: CityFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const create = useCreateCity();
  const update = useUpdateCity();
  const schema = useMemo(() => {
    const optional = z.string().trim().max(NAME_MAX, t("locations.err_too_long"));
    return z.object({
      name_ru: optional.min(1, t("locations.err_required")),
      name_uz: optional,
      name_en: optional,
    });
  }, [t]);
  type Values = z.infer<typeof schema>;
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name_ru: city?.name_ru ?? "",
      name_uz: city?.name_uz ?? "",
      name_en: city?.name_en ?? "",
    },
  });
  const { save, rootError } = useFormSave<Values, (typeof FIELDS)[number]>(
    {
      fields: FIELDS,
      savedKey: "locations.saved",
      byCode: { LOCATION_NAME_TAKEN: { field: "name_ru", message: t("locations.name_taken") } },
    },
    setError,
    onDone,
  );
  const { errors } = formState;
  const pending = create.isPending || update.isPending;

  const submit = handleSubmit((values) => {
    const body = {
      name_ru: values.name_ru,
      ...(values.name_uz === "" ? {} : { name_uz: values.name_uz }),
      ...(values.name_en === "" ? {} : { name_en: values.name_en }),
    };
    return save(() =>
      city
        ? update.mutateAsync({ id: city.id, body })
        : create.mutateAsync({ region_id: regionId, ...body }),
    );
  });

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-4"
      aria-label={city ? cityName(city, locale) : t("locations.city_create")}
    >
      {rootError ? <Banner variant="error">{rootError}</Banner> : null}
      <Field label={t("locations.f_name_ru")} error={errors.name_ru?.message}>
        <Input autoComplete="off" {...register("name_ru")} />
      </Field>
      <Field label={t("locations.f_name_uz")} error={errors.name_uz?.message}>
        <Input autoComplete="off" {...register("name_uz")} />
      </Field>
      <Field label={t("locations.f_name_en")} error={errors.name_en?.message}>
        <Input autoComplete="off" {...register("name_en")} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          {t("actions.save")}
        </Button>
        <Button variant="secondary" disabled={pending} onClick={onDone}>
          {t("actions.cancel")}
        </Button>
      </div>
    </form>
  );
}
