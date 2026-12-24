import { Banner, ChoiceCheckbox, toast } from "@pm/ui";
import { useId, useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { usePutBasketOperators } from "@/entities/basket";
import { OperatorsPicker } from "@/entities/operator";
import { describeError, type BasketOperator } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { FormDialog } from "@/shared/ui";

const FORM_ID = "basket-operators-form";

interface BasketOperatorsDialogProps {
  basketId: string;
  current: readonly BasketOperator[];
  onClose: () => void;
}

/** Состав операторов корзины; отключённые в нём не сохраняются. Можно сразу раздать и идущую волну. */
export function BasketOperatorsDialog({ basketId, current, onClose }: BasketOperatorsDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const pickerId = useId();
  const put = usePutBasketOperators(basketId);
  const [selected, setSelected] = useState<string[]>(() =>
    current.filter((item) => item.status !== "disabled").map((item) => item.id),
  );
  const [apply, setApply] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    setError(null);
    try {
      const result = await put.mutateAsync({
        operator_ids: selected,
        apply_to_active_waves: apply,
      });
      toast.success(
        result.applied_to_tasks > 0
          ? t("baskets.operators_saved_tasks", { count: result.applied_to_tasks })
          : t("baskets.operators_saved"),
      );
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
      title={t("baskets.operators_title")}
      formId={FORM_ID}
      submitLabel={t("settings_common.save")}
      pending={put.isPending}
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {error ? <Banner variant="error">{error}</Banner> : null}
        <div className="flex flex-col gap-2">
          <label htmlFor={pickerId} className="text-label text-text-secondary">
            {t("baskets.f_operators")}
          </label>
          <OperatorsPicker id={pickerId} value={selected} onChange={setSelected} />
          <span className="text-label text-text-secondary">{t("baskets.f_operators_hint")}</span>
        </div>
        <ChoiceCheckbox
          checked={apply}
          onCheckedChange={(value) => setApply(value === true)}
          label={t("operator_markets.apply_active")}
          meta={t("baskets.operators_apply_hint")}
          className="border-b-0"
        />
      </form>
    </FormDialog>
  );
}
