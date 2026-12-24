import { useTranslation } from "react-i18next";
import { useCanManageOperators } from "@/entities/operator";
import type { Operator } from "@/shared/api";
import { OneTimeTasks } from "./OneTimeTasks";
import { PermanentMarkets } from "./PermanentMarkets";

/** Блок «Маркеты» профиля оператора (макет OperatorProfile, AD-3.02): постоянные и разовые назначения. */
export function OperatorMarkets({ operator }: { operator: Operator }) {
  const { t } = useTranslation();
  const canManage = useCanManageOperators();
  return (
    <>
      <section aria-label={t("operator_markets.permanent")} className="flex flex-col gap-3">
        <h3 className="text-body-strong">{t("operator_markets.permanent")}</h3>
        <p className="text-label text-text-secondary">{t("operator_markets.permanent_hint")}</p>
        <PermanentMarkets operator={operator} canManage={canManage} />
      </section>
      <section aria-label={t("operator_markets.one_time")} className="flex flex-col gap-3">
        <h3 className="text-body-strong">{t("operator_markets.one_time")}</h3>
        <p className="text-label text-text-secondary">{t("operator_markets.one_time_hint")}</p>
        <OneTimeTasks operator={operator} canManage={canManage} />
      </section>
    </>
  );
}
