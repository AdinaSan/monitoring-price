import { Banner, Field, ResponsiveSelect } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionName } from "@/entities/region";
import { ROUTES } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import type { AnchorRegion } from "../model/plan";
import { NewTabLink } from "./NewTabLink";

interface AnchorStoresProps {
  anchors: readonly AnchorRegion[];
  /** Показывать, где магазин не выбран. */
  showErrors: boolean;
  onChange: (regionId: string, ourStoreId: string) => void;
}

/** Опорный магазин Korzinka в каждом регионе, где отмечены сети. */
export function AnchorStores({ anchors, showErrors, onChange }: AnchorStoresProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <section
      aria-label={t("basket_wizard.anchors_title")}
      className="flex flex-col gap-3 border-t border-border pt-4"
    >
      <div className="flex flex-col gap-1">
        <h3 className="text-body-strong">{t("basket_wizard.anchors_title")}</h3>
        <p className="text-body text-text-secondary">{t("basket_wizard.anchors_text")}</p>
      </div>
      {anchors.map(({ region, stores, chosen }) => {
        const name = regionName(region, locale);
        if (stores.length === 0) {
          return (
            <Banner key={region.id} variant="warning" title={name}>
              <span>
                {t("basket_wizard.anchor_none")}{" "}
                <NewTabLink to={ROUTES.settingsOurStores}>
                  {t("basket_wizard.anchor_none_action")}
                </NewTabLink>
              </span>
            </Banner>
          );
        }
        return (
          <Field
            key={region.id}
            label={name}
            error={
              showErrors && chosen === null
                ? t("basket_wizard.err_anchor", { region: name })
                : undefined
            }
          >
            <ResponsiveSelect
              title={name}
              searchable
              placeholder={t("basket_wizard.anchor_pick")}
              options={stores.map((store) => ({
                value: store.id,
                label: `${store.name} · ${store.code}`,
              }))}
              value={chosen?.id ?? ""}
              onValueChange={(next) => onChange(region.id, next)}
            />
          </Field>
        );
      })}
    </section>
  );
}
