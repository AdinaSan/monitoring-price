import { zodResolver } from "@hookform/resolvers/zod";
import { appIcons, Banner, Button, Icon, toast } from "@pm/ui";
import { useMemo, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useAddCompetitorStores, useCreateCompetitor } from "@/entities/location";
import { COMPETITOR_STORES_MAX, describeError, type Competitor } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { FormDialog } from "@/shared/ui";
import {
  competitorFormSchema,
  emptyStore,
  initialValues,
  toCreateRequest,
  toStoreInputs,
  type CompetitorFormValues,
} from "../model/competitor-form";
import { competitorFieldErrors } from "../model/server-errors";
import { storeOutcomes } from "../model/store-outcome";
import { CompetitorFields } from "./CompetitorFields";
import { StoreFields } from "./StoreFields";

const FORM_ID = "competitor-form";

interface CompetitorFormDialogProps {
  /** Конкурент, которому добавляют маркеты; `null` — новый конкурент вместе с маркетами. */
  competitor: Competitor | null;
  onClose: () => void;
}

/** «Новый конкурент» и «Новый маркет»: всё вносится в одном окне и сохраняется одним запросом. */
export function CompetitorFormDialog({ competitor, onClose }: CompetitorFormDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const create = useCreateCompetitor();
  const addStores = useAddCompetitorStores();
  const [rootError, setRootError] = useState<string | null>(null);
  const schema = useMemo(() => competitorFormSchema(t), [t]);
  const form = useForm<CompetitorFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(competitor),
  });
  const { control } = form;
  const stores = useFieldArray({ control, name: "stores" });
  const [kind, pricesDiffer, values] = useWatch({
    control,
    name: ["kind", "prices_differ", "stores"],
  });
  const isBazaar = kind === "bazaar";
  const outcomes = storeOutcomes(
    values.map((item) => item.region_id),
    competitor?.primary_regions.map((region) => region.region_id) ?? [],
    !isBazaar && pricesDiffer,
  );

  const submit = form.handleSubmit(async (valid) => {
    setRootError(null);
    try {
      if (competitor) {
        await addStores.mutateAsync({ id: competitor.id, stores: toStoreInputs(valid) });
      } else {
        await create.mutateAsync(toCreateRequest(valid));
      }
    } catch (error) {
      const fields = competitorFieldErrors(error, t);
      for (const { path, message } of fields) form.setError(path, { type: "server", message });
      if (fields.length === 0) setRootError(describeError(error, locale));
      return;
    }
    toast.success(
      competitor
        ? t("competitors.stores_added", { count: valid.stores.length })
        : t("competitors.created", { name: valid.name }),
    );
    onClose();
  });

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={
        competitor
          ? t("competitors.new_store_title", { name: competitor.name })
          : t("competitors.new_title")
      }
      formId={FORM_ID}
      submitLabel={t("actions.save")}
      pending={create.isPending || addStores.isPending}
      size="lg"
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        {competitor ? null : (
          <>
            <CompetitorFields form={form} />
            <h3 className="text-body-strong">
              {isBazaar ? t("competitors.stores_title_bazaar") : t("competitors.stores_title")}
            </h3>
          </>
        )}
        {stores.fields.map((field, index) => (
          <StoreFields
            key={field.id}
            form={form}
            control={control}
            index={index}
            withOurStore={isBazaar}
            outcome={outcomes[index] ?? null}
            onRemove={stores.fields.length > 1 ? () => stores.remove(index) : null}
          />
        ))}
        {stores.fields.length < COMPETITOR_STORES_MAX ? (
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            onClick={() => stores.append(emptyStore(values.at(-1)?.region_id))}
          >
            <Icon icon={appIcons.add} />
            {t("competitors.more_store")}
          </Button>
        ) : null}
      </form>
    </FormDialog>
  );
}
