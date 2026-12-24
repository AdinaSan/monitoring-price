import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

/** Ссылка в соседнюю вкладку: заполненное в мастере остаётся на месте. */
export function NewTabLink({ to, children }: { to: string; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Link to={to} target="_blank" rel="noreferrer" className="text-body-strong underline">
      {children}
      <span className="sr-only"> ({t("basket_wizard.new_tab")})</span>
    </Link>
  );
}
