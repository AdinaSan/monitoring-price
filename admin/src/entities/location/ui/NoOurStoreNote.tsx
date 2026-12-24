import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ROUTES } from "@/shared/config/routes";
import { TEXT_LINK_CLASS } from "@/shared/ui";

/** В регионе нет нашего магазина: пару не выбрать, пока его не добавят. */
export function NoOurStoreNote() {
  const { t } = useTranslation();
  return (
    <p className="text-label text-text-secondary">
      {t("locations.no_our_store")}{" "}
      <Link to={ROUTES.settingsOurStores} className={TEXT_LINK_CLASS}>
        {t("locations.open_our_stores")}
      </Link>
    </p>
  );
}
