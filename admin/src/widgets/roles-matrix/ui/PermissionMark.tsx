import { appIcons, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";

/** Да — галочка, нет — тире; смысл дублируется скрытым текстом для скринридера. */
export function PermissionMark({ granted }: { granted: boolean }) {
  const { t } = useTranslation();
  return granted ? (
    <span className="inline-flex items-center text-ink">
      <Icon icon={appIcons.check} />
      <span className="sr-only">{t("matrix.yes")}</span>
    </span>
  ) : (
    <span className="text-text-tertiary">
      <span aria-hidden>—</span>
      <span className="sr-only">{t("matrix.no")}</span>
    </span>
  );
}
