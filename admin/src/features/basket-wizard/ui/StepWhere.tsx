import { appIcons, Button, EmptyState } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { Competitor } from "@/shared/api";
import { competitorPath, ROUTES } from "@/shared/config/routes";
import type { PlaceGroup } from "../model/places";
import type { Wizard } from "../model/use-wizard";
import { togglePlaces } from "../model/wizard-state";
import { AnchorStores } from "./AnchorStores";
import { NewTabLink } from "./NewTabLink";
import { PlaceGroupFields } from "./PlaceGroupFields";

interface StepWhereProps {
  wizard: Wizard;
  groups: readonly PlaceGroup[];
  /** Конкуренты без маркетов: отметить нечего, показываем почему и где добавить. */
  withoutStores: readonly Competitor[];
}

/** «Где проверяем»: сети по регионам, базары и отдельные филиалы, опорные магазины регионов. */
export function StepWhere({ wizard, groups, withoutStores }: StepWhereProps) {
  const { t } = useTranslation();
  const { state, update, plan, tried } = wizard;
  if (groups.length === 0) {
    return (
      <EmptyState
        icon={appIcons.store}
        title={t("basket_wizard.where_empty_title")}
        description={t("basket_wizard.where_empty_text")}
        actions={
          <Button asChild variant="secondary">
            <Link to={ROUTES.settingsCompetitors} target="_blank" rel="noreferrer">
              {t("basket_wizard.where_empty_action")}
              <span className="sr-only"> ({t("basket_wizard.new_tab")})</span>
            </Link>
          </Button>
        }
      />
    );
  }
  const selected = new Set(state.placeKeys);
  return (
    <>
      <p className="text-body text-text-secondary">
        {t("basket_wizard.where_lead")}{" "}
        <NewTabLink to={ROUTES.settingsCompetitors}>{t("basket_wizard.where_link")}</NewTabLink>.
      </p>
      <div className="overflow-hidden rounded-card border border-border">
        {groups.map((group) => (
          <PlaceGroupFields
            key={group.competitor.id}
            group={group}
            selected={selected}
            onToggle={(keys, next) => update((current) => togglePlaces(current, keys, next))}
          />
        ))}
      </div>
      {withoutStores.length > 0 ? (
        <div className="flex flex-col gap-1 text-label text-text-secondary">
          <p>{t("basket_wizard.where_no_stores")}</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {withoutStores.map((competitor) => (
              <li key={competitor.id}>
                <NewTabLink to={competitorPath(competitor.name)}>{competitor.name}</NewTabLink>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {plan.anchors.length > 0 ? (
        <AnchorStores
          anchors={plan.anchors}
          showErrors={tried.has("where")}
          onChange={(regionId, ourStoreId) =>
            update((current) => ({
              ...current,
              regionStores: { ...current.regionStores, [regionId]: ourStoreId },
            }))
          }
        />
      ) : null}
    </>
  );
}
