import { Button, ResponsiveDialog } from "@pm/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface FormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Id формы внутри: кнопка в подвале отправляет её через `form`. */
  formId: string;
  submitLabel: string;
  pending: boolean;
  size?: "md" | "lg";
  children: ReactNode;
}

/** Окно с формой: окно по центру на десктопе, шторка на телефоне; пока идёт запрос, закрыть нельзя. */
export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  formId,
  submitLabel,
  pending,
  size,
  children,
}: FormDialogProps) {
  const { t } = useTranslation();
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      closeLabel={t("header.close")}
      dismissible={!pending}
      size={size}
      footer={
        <>
          <Button type="submit" form={formId} loading={pending}>
            {submitLabel}
          </Button>
          <Button variant="secondary" disabled={pending} onClick={() => onOpenChange(false)}>
            {t("actions.cancel")}
          </Button>
        </>
      }
    >
      {children}
    </ResponsiveDialog>
  );
}
