import { appIcons, Avatar, Button, Icon, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { ROLE_TAG_STATUS, useLogout, useSession } from "@/entities/session";
import { PageTitle } from "@/shared/ui";

/** Шапка профиля (MyProfile): аватар, ФИО, роль и «Выйти». */
export function ProfileHero() {
  const { t } = useTranslation();
  const me = useSession();
  const logout = useLogout();

  return (
    <div className="flex flex-wrap items-center gap-4 md:gap-6">
      <Avatar name={me.full_name} size="lg" />
      <div className="flex min-w-0 flex-1 basis-60 flex-col items-start gap-2">
        <PageTitle size="sub">{me.full_name}</PageTitle>
        <StatusTag status={ROLE_TAG_STATUS[me.role]}>{t(`roles.${me.role}`)}</StatusTag>
      </div>
      <Button variant="secondary" loading={logout.isPending} onClick={() => logout.mutate()}>
        <Icon icon={appIcons.logout} />
        {t("header.logout")}
      </Button>
    </div>
  );
}
