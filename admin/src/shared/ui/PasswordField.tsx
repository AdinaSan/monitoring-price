import { appIcons, Field, IconButton, Input } from "@pm/ui";
import { useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";

type PasswordFieldProps = Omit<ComponentProps<typeof Input>, "type"> & {
  label: string;
  error?: string;
};

/** Поле пароля с кнопкой «показать/скрыть» (44px) внутри поля. `autoComplete` по умолчанию — вход (`current-password`). */
export function PasswordField({ label, error, ...inputProps }: PasswordFieldProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <Field
      label={label}
      error={error}
      suffix={
        <IconButton
          icon={visible ? appIcons.hide : appIcons.show}
          label={visible ? t("login.hide_password") : t("login.show_password")}
          aria-pressed={visible}
          className="-my-2 -mr-3 self-center"
          onClick={() => setVisible((value) => !value)}
        />
      }
    >
      <Input type={visible ? "text" : "password"} autoComplete="current-password" {...inputProps} />
    </Field>
  );
}
