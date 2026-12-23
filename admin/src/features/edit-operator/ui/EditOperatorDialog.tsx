import { Banner, Button, ResponsiveDialog, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { maskPhone, OperatorForm, useUpdateOperator } from "@/entities/operator";
import { regionName, useRegions } from "@/entities/region";
import type { Operator } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

const FORM_ID = "edit-operator-form";

interface EditOperatorDialogProps {
  operator: Operator;
  onClose: () => void;
}

/**
 * Изменить оператора: ФИО, телефон, регионы. Чужие для менеджера регионы показаны отдельно и
 * уходят на сервер без изменений. Убранный регион снимает закрепления и не начатые задания в нём.
 */
export function EditOperatorDialog({ operator, onClose }: EditOperatorDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const update = useUpdateOperator();
  const visible = useRegions();
  const own = new Set((visible.data ?? []).map((region) => region.id));
  const foreign = visible.data ? operator.regions.filter((region) => !own.has(region.id)) : [];

  return (
    <ResponsiveDialog
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={t("operators.edit_title")}
      description={t("operators.edit_description")}
      closeLabel={t("header.close")}
      dismissible={!update.isPending}
      footer={
        <>
          <Button type="submit" form={FORM_ID} loading={update.isPending}>
            {t("actions.save")}
          </Button>
          <Button variant="secondary" disabled={update.isPending} onClick={onClose}>
            {t("actions.cancel")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {visible.data ? (
          <OperatorForm
            id={FORM_ID}
            defaultValues={{
              full_name: operator.full_name,
              phone: maskPhone(operator.phone),
              region_ids: operator.regions
                .map((region) => region.id)
                .filter((regionId) => own.has(regionId)),
              all_regions: operator.all_regions,
            }}
            onSubmit={(body, onError) =>
              update.mutate(
                {
                  id: operator.id,
                  body: {
                    ...body,
                    region_ids: [...foreign.map((region) => region.id), ...body.region_ids],
                  },
                },
                {
                  onSuccess: (saved) => {
                    toast.success(t("operators.updated", { name: saved.full_name }));
                    onClose();
                  },
                  onError,
                },
              )
            }
          />
        ) : null}
        {foreign.length > 0 ? (
          <Banner variant="info">
            {t("operators.foreign_regions", {
              regions: foreign.map((region) => regionName(region, locale)).join(", "),
            })}
          </Banner>
        ) : null}
      </div>
    </ResponsiveDialog>
  );
}
