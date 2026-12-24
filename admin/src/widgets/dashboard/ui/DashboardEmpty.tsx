import { appIcons, Button, EmptyState } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useBaskets } from "@/entities/basket";
import { hasPermission, useSession } from "@/entities/session";
import { basketPath, ROUTES } from "@/shared/config/routes";
import { setupStep, type SetupStep } from "../model/setup-step";

/** Корзин единицы: одна страница API. */
const BASKETS_QUERY = { page: 1, page_size: 100 } as const;

/** Настройка не закончена: какой именно шаг и ссылка на него; без права на настройки — кого попросить. */
function SetupEmpty({ step, canBaskets }: { step: SetupStep; canBaskets: boolean }) {
  const { t } = useTranslation();
  const what = t(`dashboard_screen.setup_${step.kind}`, { basket: step.basket?.name ?? "" });
  return (
    <EmptyState
      icon={appIcons.time}
      title={t("dashboard_screen.setup_title")}
      description={canBaskets ? what : `${what} ${t("dashboard_screen.setup_ask")}`}
      actions={
        canBaskets ? (
          <Button asChild>
            <Link to={step.basket ? basketPath(step.basket.id) : ROUTES.settingsBaskets}>
              {t(
                step.basket
                  ? "dashboard_screen.setup_open_basket"
                  : "dashboard_screen.setup_open_baskets",
              )}
            </Link>
          </Button>
        ) : null
      }
    />
  );
}

/**
 * «Сейчас сборов нет» (States): нет ни идущих сборов, ни закрытых с незавершёнными маркетами. Если сбор
 * не может начаться, называем недостающий шаг настройки; иначе — ссылки на операторов и корзины по правам.
 */
export function DashboardEmpty() {
  const { t } = useTranslation();
  const session = useSession();
  const canAssign = hasPermission(session, "operators.view");
  const canBaskets = hasPermission(session, "settings.manage");
  const baskets = useBaskets(BASKETS_QUERY);
  const step = baskets.data ? setupStep(baskets.data.items) : null;
  if (step) return <SetupEmpty step={step} canBaskets={canBaskets} />;
  return (
    <EmptyState
      icon={appIcons.time}
      title={t("dashboard_screen.empty_title")}
      description={t("dashboard_screen.empty_text")}
      actions={
        canAssign || canBaskets ? (
          <div className="flex flex-wrap justify-center gap-3">
            {canAssign ? (
              <Button asChild>
                <Link to={ROUTES.operators}>{t("dashboard_screen.empty_assign")}</Link>
              </Button>
            ) : null}
            {canBaskets ? (
              <Button asChild variant="secondary">
                <Link to={ROUTES.settingsBaskets}>{t("dashboard_screen.empty_baskets")}</Link>
              </Button>
            ) : null}
          </div>
        ) : null
      }
    />
  );
}
