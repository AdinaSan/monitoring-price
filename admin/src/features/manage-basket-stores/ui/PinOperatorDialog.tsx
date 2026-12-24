import { Banner, ChoiceCheckbox, ResponsiveSelect, toast, type SelectOption } from "@pm/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { useDeleteStoreAssignment, usePutStoreAssignment } from "@/entities/assignment";
import { operatorOption, useAssignableOperators } from "@/entities/operator";
import { describeError, type BasketStore } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { FormDialog, QueryErrorState } from "@/shared/ui";

const FORM_ID = "pin-operator-form";
/** «Не закреплять»: маркет получат операторы корзины. */
const NOBODY = "none";

interface PinOperatorDialogProps {
  store: BasketStore;
  onClose: () => void;
}

/** Закрепление одного оператора за маркетом. Действует во всех корзинах и важнее операторов корзины. */
export function PinOperatorDialog({ store, onClose }: PinOperatorDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const client = useQueryClient();
  const selectId = useId();
  const operators = useAssignableOperators(store.region.id);
  const put = usePutStoreAssignment();
  const remove = useDeleteStoreAssignment();
  const pinned = store.operator_source === "store" ? store.operators[0]?.id : undefined;
  const [selected, setSelected] = useState(pinned ?? NOBODY);
  const [apply, setApply] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const options: SelectOption[] = [
    { value: NOBODY, label: t("baskets.pin_nobody") },
    ...(operators.data ?? []).map((item) => operatorOption(item, locale, t)),
  ];

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    setError(null);
    try {
      if (selected !== NOBODY) {
        await put.mutateAsync({
          storeId: store.store_id,
          body: { operator_id: selected, apply_to_active_waves: apply },
        });
      } else if (pinned !== undefined) {
        await remove.mutateAsync({ storeId: store.store_id, applyToActiveWaves: apply });
      }
      await client.invalidateQueries();
      toast.success(t("baskets.pin_saved"));
      onClose();
    } catch (failure) {
      setError(describeError(failure, locale));
    }
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("baskets.pin_title", { name: store.name })}
      formId={FORM_ID}
      submitLabel={t("settings_common.save")}
      pending={put.isPending || remove.isPending}
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {error ? <Banner variant="error">{error}</Banner> : null}
        {operators.error ? (
          <QueryErrorState error={operators.error} onRetry={() => void operators.refetch()} />
        ) : null}
        <div className="flex flex-col gap-2">
          <label htmlFor={selectId} className="text-label text-text-secondary">
            {t("baskets.pin_field")}
          </label>
          <ResponsiveSelect
            id={selectId}
            title={t("baskets.pin_field")}
            placeholder={t("baskets.pin_nobody")}
            searchable
            disabled={operators.isPending}
            options={options}
            value={selected}
            onValueChange={setSelected}
          />
          <span className="text-label text-text-secondary">{t("baskets.pin_hint")}</span>
        </div>
        <ChoiceCheckbox
          checked={apply}
          onCheckedChange={(value) => setApply(value === true)}
          label={t("operator_markets.apply_active")}
          meta={t("operator_markets.apply_active_hint")}
          className="border-b-0"
        />
      </form>
    </FormDialog>
  );
}
