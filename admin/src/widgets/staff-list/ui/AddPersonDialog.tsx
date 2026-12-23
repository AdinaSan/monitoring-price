import { Button, ResponsiveDialog } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PERSON_ROLES, RoleChoice, useCreateStaff, type PersonRole } from "@/entities/office-user";
import { useCreateOperator } from "@/entities/operator";
import { CreateOperatorForm } from "@/features/create-operator";
import { CreateStaffForm } from "@/features/create-staff";
import type { OperatorWithInvitation } from "@/shared/api";

const FORM_ID = "add-person-form";
const DEFAULT_ROLE: PersonRole = "manager";

interface AddPersonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Создан оператор: родитель показывает окно со ссылкой-приглашением (она видна только сейчас). */
  onOperatorCreated: (issued: OperatorWithInvitation) => void;
}

/**
 * «Добавить сотрудника» (RolesAssign): сначала роль, под ней — поля этой роли. Сотрудник офиса входит
 * по логину и паролю, оператор — по ссылке-приглашению в Telegram. Окно на десктопе, шторка на телефоне.
 */
export function AddPersonDialog({ open, onOpenChange, onOperatorCreated }: AddPersonDialogProps) {
  const { t } = useTranslation();
  const [role, setRole] = useState<PersonRole>(DEFAULT_ROLE);
  const staff = useCreateStaff();
  const operator = useCreateOperator();
  const isPending = staff.isPending || operator.isPending;

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      staff.reset();
      operator.reset();
      setRole(DEFAULT_ROLE);
    }
    onOpenChange(next);
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={t("staff.create_title")}
      description={t(
        role === "operator" ? "operators.create_description" : "staff.create_description",
      )}
      closeLabel={t("header.close")}
      dismissible={!isPending}
      footer={
        <>
          <Button type="submit" form={FORM_ID} loading={isPending}>
            {t(role === "operator" ? "operators.create_submit" : "staff.create_submit")}
          </Button>
          <Button variant="secondary" disabled={isPending} onClick={() => handleOpenChange(false)}>
            {t("actions.cancel")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <RoleChoice roles={PERSON_ROLES} value={role} onChange={setRole} disabled={isPending} />
        {role === "operator" ? (
          <CreateOperatorForm
            id={FORM_ID}
            mutation={operator}
            onCreated={(issued) => {
              handleOpenChange(false);
              onOperatorCreated(issued);
            }}
          />
        ) : (
          <CreateStaffForm
            id={FORM_ID}
            role={role}
            mutation={staff}
            onCreated={() => handleOpenChange(false)}
          />
        )}
      </div>
    </ResponsiveDialog>
  );
}
