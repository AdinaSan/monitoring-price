import { appIcons, Button, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ROUTES } from "@/shared/config/routes";

/** Кнопка «Обучение и инструкции» в шапке: рядом с аккаунтом, видна на любом экране. */
export function HelpButton() {
  const { t } = useTranslation();
  return (
    <Button asChild variant="ghost" shape="pill" size="icon">
      <Link to={ROUTES.help} title={t("help.open")}>
        <Icon icon={appIcons.help} />
        <span className="sr-only">{t("help.open")}</span>
      </Link>
    </Button>
  );
}
