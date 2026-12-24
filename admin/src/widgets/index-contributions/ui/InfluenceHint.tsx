import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useCanOpen } from "@/entities/link";
import { helpPath, ROUTES } from "@/shared/config/routes";
import { InfoHint, TEXT_LINK_CLASS } from "@/shared/ui";

/** Статья «Индексы и виджеты» раздела «Обучение». */
const HELP_SLUG = "indexes";

/** «Как считается вклад в PI»: вес и отклонение, формула PI одной строкой, как читать число и список. */
export function InfluenceHint({ heading }: { heading?: ReactNode }) {
  const { t } = useTranslation();
  const canOpenMetrics = useCanOpen(ROUTES.settingsMetrics);
  const title = t("hints.influence_title");
  return (
    <InfoHint title={title} label={title} heading={heading}>
      <p>{t("hints.influence_contribution")}</p>
      <p>{t("hints.influence_weight")}</p>
      <p className="text-body-strong">{t("hints.influence_formula")}</p>
      <p>{t("hints.influence_read")}</p>
      <p>{t("hints.influence_order")}</p>
      <p className="flex flex-wrap gap-x-4 border-t border-border pt-2 text-label">
        {canOpenMetrics ? (
          <Link to={ROUTES.settingsMetrics} className={TEXT_LINK_CLASS}>
            {t("hints.influence_formula_link")}
          </Link>
        ) : null}
        <Link to={helpPath(HELP_SLUG)} className={TEXT_LINK_CLASS}>
          {t("hints.influence_help_link")}
        </Link>
      </p>
    </InfoHint>
  );
}
