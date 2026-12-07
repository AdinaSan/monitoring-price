import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Button, GroupList, ResponsiveDialog, toast } from "@pm/ui";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { mapStaffError, StaffIdentity, useResetStaffPassword } from "@/entities/office-user";
import { PASSWORD_MAX_LENGTH, type OfficeUser } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { PasswordField } from "@/shared/ui";

const FORM_ID = "reset-password-form";

interface ResetPasswordDialogProps {
  user: OfficeUser;
  onClose: () => void;
}

/**
 * Сброс пароля сотрудника (только суперадмин): новый пароль, который суперадмин сообщает сам.
 * Сброс снимает блокировку входа и завершает все сеансы сотрудника — об этом предупреждаем до отправки.
 */
export function ResetPasswordDialog({ user, onClose }: ResetPasswordDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const reset = useResetStaffPassword();
  const [rootError, setRootError] = useState<string | null>(null);
  const schema = useMemo(
    () =>
      z.object({
        password: z
          .string()
          .min(1, t("staff.password_required"))
          .max(PASSWORD_MAX_LENGTH, t("staff.password_max", { count: PASSWORD_MAX_LENGTH })),
      }),
    [t],
  );
  const { register, handleSubmit, setError, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { password: "" },
  });

  const submit = handleSubmit(({ password }) => {
    setRootError(null);
    reset.mutate(
      { id: user.id, password },
      {
        onSuccess: () => {
          toast.success(t("staff.password_reset_done", { name: user.full_name }));
          onClose();
        },
        onError: (error) => {
          const mapped = mapStaffError(error, t, locale);
          if (mapped.fields.password) setError("password", { message: mapped.fields.password });
          setRootError(mapped.root);
        },
      },
    );
  });

  return (
    <ResponsiveDialog
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={t("staff.reset_title")}
      description={t("staff.reset_description")}
      closeLabel={t("header.close")}
      dismissible={!reset.isPending}
      footer={
        <>
          <Button type="submit" form={FORM_ID} loading={reset.isPending}>
            {t("staff.reset_submit")}
          </Button>
          <Button variant="secondary" disabled={reset.isPending} onClick={onClose}>
            {t("actions.cancel")}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <GroupList>
          <div className="px-4 py-3">
            <StaffIdentity user={user} />
          </div>
        </GroupList>
        <PasswordField
          label={t("staff.new_password")}
          error={formState.errors.password?.message}
          autoComplete="new-password"
          {...register("password")}
        />
        <p className="text-label text-text-secondary">{t("staff.password_hint")}</p>
      </form>
    </ResponsiveDialog>
  );
}
