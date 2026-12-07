import { Avatar, Button, ResponsiveMenu } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useSession } from "@/entities/session";
import { useAccountItems } from "../model/use-account-items";
import { shortName } from "../model/user-labels";

/** Аккаунт в шапке: аватар, имя и роль → меню (профиль, настройки, роли, выход). Шторка снизу на телефоне. */
export function AccountMenu() {
  const { t } = useTranslation();
  const me = useSession();
  const { items } = useAccountItems();

  return (
    <ResponsiveMenu
      title={me.full_name}
      aria-label={t("header.account")}
      items={items}
      trigger={
        <Button variant="ghost" shape="pill" className="gap-2 px-2">
          {/* Имя кнопки — «Аккаунт» и видимые инициалы/имя (WCAG 2.5.3), без `aria-label`. */}
          <span className="sr-only">{t("header.account")}</span>
          <Avatar name={me.full_name} size="sm" />
          <span className="hidden flex-col text-left 2xl:flex">
            <span className="text-body-strong">{shortName(me.full_name)}</span>
            <span className="text-label text-text-secondary">{t(`roles.${me.role}`)}</span>
          </span>
        </Button>
      }
    />
  );
}
