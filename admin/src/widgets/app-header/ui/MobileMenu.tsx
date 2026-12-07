import {
  Avatar,
  IconButton,
  appIcons,
  ResponsiveDialog,
  StatusTag,
  Button,
  Icon,
  Separator,
  isMenuAction,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ROLE_TAG_STATUS, useSession } from "@/entities/session";
import { LanguageSwitch } from "@/features/switch-language";
import { useAccountItems } from "../model/use-account-items";
import { NavLinks } from "./NavLinks";
import { RegionSelect } from "./RegionSelect";

/**
 * Меню компактной шапки: разделы, регион, язык и аккаунт в шторке снизу (до `md`) или окне (шире).
 * Заменяет горизонтально прокручиваемую полосу из макета (design-review-S0, П-3).
 */
export function MobileMenu() {
  const { t } = useTranslation();
  const me = useSession();
  const [open, setOpen] = useState(false);
  const { items } = useAccountItems();

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={setOpen}
      title={t("header.menu")}
      closeLabel={t("header.close")}
      trigger={<IconButton icon={appIcons.menu} label={t("header.open_menu")} />}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Avatar name={me.full_name} size="md" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-body-strong break-words">{me.full_name}</span>
            <span className="text-label break-words text-text-secondary">{me.email}</span>
          </span>
          <StatusTag status={ROLE_TAG_STATUS[me.role]}>{t(`roles.${me.role}`)}</StatusTag>
        </div>
        <Separator />
        <NavLinks layout="list" onNavigate={() => setOpen(false)} />
        <Separator />
        <RegionSelect variant="list" />
        <div className="flex items-center justify-between gap-3">
          <span className="text-label text-text-secondary">{t("common.language")}</span>
          <LanguageSwitch />
        </div>
        <Separator />
        <div className="flex flex-col">
          {items.filter(isMenuAction).map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              shape="rect"
              size="lg"
              disabled={item.disabled}
              className="justify-start gap-3"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.icon ? <Icon icon={item.icon} /> : null}
              {item.label}
            </Button>
          ))}
        </div>
      </div>
    </ResponsiveDialog>
  );
}
