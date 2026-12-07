import { Button, ResponsiveDialog } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useCreateOperator } from "@/entities/operator";
import type { OperatorWithInvitation } from "@/shared/api";
import { CreateOperatorForm } from "./CreateOperatorForm";

const FORM_ID = "create-operator-form";

interface CreateOperatorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Оператор создан: родитель показывает окно со ссылкой (она видна только сейчас). */
  onCreated: (issued: OperatorWithInvitation) => void;
}

/** Окно «Добавить оператора» (Operators): по центру на десктопе, шторка снизу на телефоне. */
export function CreateOperatorDialog({ open, onOpenChange, onCreated }: CreateOperatorDialogProps) {
  const { t } = useTranslation();
  const mutation = useCreateOperator();

  const handleOpenChange = (next: boolean) => {
    if (!next) mutation.reset();
    onOpenChange(next);
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={t("operators.create_title")}
      description={t("operators.create_description")}
      closeLabel={t("header.close")}
      dismissible={!mutation.isPending}
      footer={
        <>
          <Button type="submit" form={FORM_ID} loading={mutation.isPending}>
            {t("operators.create_submit")}
          </Button>
          <Button
            variant="secondary"
            disabled={mutation.isPending}
            onClick={() => handleOpenChange(false)}
          >
            {t("actions.cancel")}
          </Button>
        </>
      }
    >
      {open ? (
        <CreateOperatorForm
          id={FORM_ID}
          mutation={mutation}
          onCreated={(issued) => {
            handleOpenChange(false);
            onCreated(issued);
          }}
        />
      ) : null}
    </ResponsiveDialog>
  );
}
