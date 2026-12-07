import { Button, ResponsiveDialog } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useCreateStaff } from "@/entities/office-user";
import { CreateStaffForm } from "./CreateStaffForm";

const FORM_ID = "create-staff-form";

interface CreateStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Окно «Добавить сотрудника» (RolesAssign): окно по центру на десктопе, шторка снизу на телефоне. */
export function CreateStaffDialog({ open, onOpenChange }: CreateStaffDialogProps) {
  const { t } = useTranslation();
  const mutation = useCreateStaff();

  const handleOpenChange = (next: boolean) => {
    if (!next) mutation.reset();
    onOpenChange(next);
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={t("staff.create_title")}
      description={t("staff.create_description")}
      closeLabel={t("header.close")}
      dismissible={!mutation.isPending}
      footer={
        <>
          <Button type="submit" form={FORM_ID} loading={mutation.isPending}>
            {t("staff.create_submit")}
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
      <CreateStaffForm id={FORM_ID} mutation={mutation} onCreated={() => handleOpenChange(false)} />
    </ResponsiveDialog>
  );
}
