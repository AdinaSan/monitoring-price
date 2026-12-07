import { GroupList, GroupListItem } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useSettingsSections } from "../model/settings-sections";

/** Список разделов настроек для телефона: строка — ссылка на раздел, шеврон справа. */
export function SettingsSectionList() {
  const { t } = useTranslation();
  const sections = useSettingsSections();
  return (
    <nav aria-label={t("sections.settings")}>
      <GroupList variant="outline">
        {sections.map((section) => (
          <GroupListItem
            key={section.route}
            asChild
            icon={section.icon}
            title={t(section.labelKey)}
            chevron
          >
            <Link to={section.route} />
          </GroupListItem>
        ))}
      </GroupList>
    </nav>
  );
}
