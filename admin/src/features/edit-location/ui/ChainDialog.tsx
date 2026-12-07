import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Field, Input, Segment, type SegmentOption } from "@pm/ui";
import { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useCreateChain, useUpdateChain } from "@/entities/location";
import { CHAIN_KINDS, type Chain, type ChainKind } from "@/shared/api";
import { FormDialog } from "@/shared/ui";
import { useFormSave } from "./use-form-save";

const FORM_ID = "chain-form";
const NAME_MAX = 120;
const FIELDS = ["name", "kind"] as const;

function isKind(value: string): value is ChainKind {
  return CHAIN_KINDS.some((kind) => kind === value);
}

interface ChainDialogProps {
  chain: Chain | null;
  onClose: () => void;
}

/** Сеть или базар: название и вид (`chain` / `bazaar`). От вида зависит расчёт PI: базар сравнивается с парным нашим магазином. */
export function ChainDialog({ chain, onClose }: ChainDialogProps) {
  const { t } = useTranslation();
  const create = useCreateChain();
  const update = useUpdateChain();
  const schema = useMemo(
    () =>
      z.object({
        name: z
          .string()
          .trim()
          .min(1, t("locations.err_required"))
          .max(NAME_MAX, t("locations.err_too_long")),
        kind: z.enum(CHAIN_KINDS),
      }),
    [t],
  );
  type Values = z.infer<typeof schema>;
  const { register, control, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: chain?.name ?? "", kind: chain?.kind ?? "chain" },
  });
  const { save, rootError } = useFormSave<Values, (typeof FIELDS)[number]>(
    {
      fields: FIELDS,
      savedKey: "locations.saved",
      byCode: { LOCATION_NAME_TAKEN: { field: "name", message: t("locations.name_taken") } },
    },
    setError,
    onClose,
  );
  const kinds: SegmentOption<ChainKind>[] = CHAIN_KINDS.map((kind) => ({
    value: kind,
    label: t(`locations.kind_${kind}`),
  }));

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={chain ? t("locations.chain_edit") : t("locations.chain_create")}
      description={t("locations.chain_description")}
      formId={FORM_ID}
      submitLabel={t("actions.save")}
      pending={create.isPending || update.isPending}
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) =>
          void handleSubmit((values) =>
            save(() =>
              chain
                ? update.mutateAsync({ id: chain.id, body: values })
                : create.mutateAsync(values),
            ),
          )(event)
        }
        className="flex flex-col gap-4"
      >
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <Field label={t("locations.f_chain_name")} error={formState.errors.name?.message}>
          <Input autoComplete="off" {...register("name")} />
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-label text-text-secondary">{t("locations.f_kind")}</span>
          <Controller
            control={control}
            name="kind"
            render={({ field }) => (
              <Segment
                aria-label={t("locations.f_kind")}
                layout="block"
                options={kinds}
                value={field.value}
                onValueChange={(next) => isKind(next) && field.onChange(next)}
              />
            )}
          />
          <span className="text-label text-text-secondary">{t("locations.f_kind_hint")}</span>
        </div>
      </form>
    </FormDialog>
  );
}
