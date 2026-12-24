import { toast } from "@pm/ui";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { datesToRequest, useCreateBasket, useUpdateBasket } from "@/entities/basket";
import type { Basket } from "@/shared/api";
import { basketPath } from "@/shared/config/routes";
import { FormDialog } from "@/shared/ui";
import type { BasketFormValues } from "../model/basket-schema";
import { BasketForm } from "./BasketForm";

const FORM_ID = "basket-form";

interface BasketDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Редактируемая корзина; `null` — создание новой (после успеха открывается её страница). */
  basket: Basket | null;
}

/** Окно «Новая корзина» / «Изменить корзину»: окно по центру на десктопе, шторка на телефоне. */
export function BasketDialog({ open, onOpenChange, basket }: BasketDialogProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const create = useCreateBasket();
  const update = useUpdateBasket(basket?.id ?? "");
  const pending = create.isPending || update.isPending;

  const onSubmit = async (values: BasketFormValues) => {
    const description = values.description === "" ? undefined : values.description;
    const ownerId = values.owner_id === "" ? undefined : values.owner_id;
    if (basket) {
      await update.mutateAsync({
        name: values.name,
        description: description ?? null,
        owner_id: ownerId ?? null,
      });
      toast.success(t("baskets.saved"));
      onOpenChange(false);
      return;
    }
    const created = await create.mutateAsync({
      code: values.code,
      name: values.name,
      description,
      owner_id: ownerId,
      operator_ids: values.operator_ids,
      schedule: values.dates.start === "" ? undefined : datesToRequest(values.dates, true),
    });
    toast.success(t("baskets.created_toast"));
    onOpenChange(false);
    void navigate(basketPath(created.id));
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(basket ? "baskets.edit_title" : "baskets.create_title")}
      formId={FORM_ID}
      submitLabel={t(basket ? "settings_common.save" : "baskets.create_submit")}
      pending={pending}
      size={basket ? undefined : "lg"}
    >
      <BasketForm id={FORM_ID} basket={basket} onSubmit={onSubmit} />
    </FormDialog>
  );
}
