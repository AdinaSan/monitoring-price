import { toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useUpdateBasket } from "@/entities/basket";
import type { Basket } from "@/shared/api";
import { FormDialog } from "@/shared/ui";
import type { BasketFormValues } from "../model/basket-schema";
import { BasketForm } from "./BasketForm";

const FORM_ID = "basket-form";

interface BasketDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  basket: Basket;
}

/** Окно «Изменить корзину»: название, тип, описание, ответственный. Создаёт корзину мастер. */
export function BasketDialog({ open, onOpenChange, basket }: BasketDialogProps) {
  const { t } = useTranslation();
  const update = useUpdateBasket(basket.id);

  const onSubmit = async (values: BasketFormValues) => {
    await update.mutateAsync({
      name: values.name,
      kind: values.kind,
      description: values.description === "" ? null : values.description,
      owner_id: values.owner_id === "" ? null : values.owner_id,
    });
    toast.success(t("baskets.saved"));
    onOpenChange(false);
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("baskets.edit_title")}
      formId={FORM_ID}
      submitLabel={t("settings_common.save")}
      pending={update.isPending}
    >
      <BasketForm id={FORM_ID} basket={basket} onSubmit={onSubmit} />
    </FormDialog>
  );
}
