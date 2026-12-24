import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import type { Locale } from "@pm/i18n";
import type { CompetitorImportInfo } from "../model/import-view";

type CityCount = CompetitorImportInfo["plan"]["new_stores_by_city"][number];

function cityLabel(city: CityCount, locale: Locale): string {
  return { ru: city.city_name_ru, uz: city.city_name_uz, en: city.city_name_en }[locale];
}

/** «Что добавится»: новые конкуренты, новые маркеты по городам и сколько маркетов уже есть. */
export function ImportCompetitorsInfo({ info }: { info: CompetitorImportInfo }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { plan } = info;
  const cities = plan.new_stores_by_city.map((city) =>
    t("competitors.import_city_count", { city: cityLabel(city, locale), count: city.stores }),
  );
  return (
    <section className="flex flex-col gap-3" aria-label={t("competitors.import_plan")}>
      <h3 className="text-body-strong">{t("competitors.import_plan")}</h3>
      <ul className="flex flex-col gap-1 text-body">
        {plan.new_competitors.length > 0 ? (
          <li>
            {t("competitors.import_new_competitors", {
              names: plan.new_competitors.map((item) => item.name).join(", "),
            })}
          </li>
        ) : null}
        <li>
          {plan.new_stores > 0
            ? t("competitors.import_new_stores", {
                count: plan.new_stores,
                cities: cities.join(", "),
              })
            : t("competitors.import_nothing_new")}
        </li>
        <li className="text-text-secondary">
          {t("competitors.import_unchanged", { count: plan.unchanged_stores })}
        </li>
      </ul>
    </section>
  );
}
