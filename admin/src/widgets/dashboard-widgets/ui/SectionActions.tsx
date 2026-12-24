import { appIcons, Button, Icon, IconButton, ResponsiveMenu } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ROUTES } from "@/shared/config/routes";

interface SectionActionsProps {
  /** Виджетов нет — «Добавить виджет» уже в пустом состоянии. */
  canAdd: boolean;
  /** Набор свой, есть что сбрасывать. */
  canReset: boolean;
  onReset: () => void;
}

/** Действия со всем набором: «Добавить виджет» и меню «⋯» со сбросом. */
export function SectionActions({ canAdd, canReset, onReset }: SectionActionsProps) {
  const { t } = useTranslation();
  const title = t("widgets.section_menu");
  return (
    <div className="flex items-center gap-1">
      {canAdd ? (
        <Button asChild variant="secondary">
          <Link to={ROUTES.widgets}>
            <Icon icon={appIcons.add} />
            {t("common.add_widget")}
          </Link>
        </Button>
      ) : null}
      {canReset ? (
        <ResponsiveMenu
          title={title}
          align="end"
          trigger={<IconButton icon={appIcons.more} label={title} />}
          items={[
            {
              id: "reset",
              label: t("widgets.reset_menu"),
              icon: appIcons.undo,
              onSelect: onReset,
            },
          ]}
        />
      ) : null}
    </div>
  );
}
