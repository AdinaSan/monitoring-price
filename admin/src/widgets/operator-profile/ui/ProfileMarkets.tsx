import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useCanManageOperators } from "@/entities/operator";
import { CollectionTasks, PermanentMarkets } from "@/features/operator-markets";
import type { Operator } from "@/shared/api";
import { HeadingHint } from "@/shared/ui";
import { LastCollection } from "./LastCollection";

/**
 * Вкладка «Маркеты»: слева — что оператор собирает сейчас (и разовое назначение на идущий сбор),
 * справа — постоянные маркеты, которые он получает в каждом новом сборе. Чем они отличаются —
 * в подсказке на заголовке. У оператора в архиве назначений нет: только список и причина.
 */
export function ProfileMarkets({ operator }: { operator: Operator }) {
  const { t } = useTranslation();
  const canManage = useCanManageOperators();
  const active = operator.status !== "disabled";
  const nowTitle = t("operator_profile.markets_title");
  const permanentTitle = t("operator_markets.permanent");
  return (
    <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-10">
      <section aria-label={nowTitle} className="flex min-w-0 flex-col gap-3">
        <HeadingHint title={nowTitle} heading={<h2 className="text-section-title">{nowTitle}</h2>}>
          <p>{t("operator_markets.one_time_hint")}</p>
        </HeadingHint>
        {active ? null : (
          <Banner variant="info" title={t("operator_markets.disabled_title")}>
            {t("operator_markets.disabled_text")}
          </Banner>
        )}
        <CollectionTasks
          operator={operator}
          canManage={canManage && active}
          fallback={<LastCollection operator={operator} />}
        />
      </section>
      {active ? (
        <section aria-label={permanentTitle} className="flex min-w-0 flex-col gap-3">
          <HeadingHint
            title={permanentTitle}
            heading={<h2 className="text-section-title">{permanentTitle}</h2>}
          >
            <p>{t("operator_markets.permanent_hint")}</p>
          </HeadingHint>
          <PermanentMarkets operator={operator} canManage={canManage} />
        </section>
      ) : null}
    </div>
  );
}
