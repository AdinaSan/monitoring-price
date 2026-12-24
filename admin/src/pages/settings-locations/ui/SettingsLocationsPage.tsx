import { useSearchParams } from "react-router";
import { ROUTES, type RoutePath } from "@/shared/config/routes";
import { Redirect } from "@/shared/ui";

const TAB_PARAM = "tab";
/** Вкладки прежнего экрана «Маркеты и регионы» → новые разделы; остальные вели на маркеты и сети. */
const TAB_ROUTES: Readonly<Partial<Record<string, RoutePath>>> = {
  regions: ROUTES.settingsRegions,
  ours: ROUTES.settingsOurStores,
};

/** Старый адрес `/settings/locations`: сохранённые ссылки открывают новый раздел своей вкладки. */
export function SettingsLocationsPage() {
  const [params] = useSearchParams();
  const tab = params.get(TAB_PARAM) ?? "";
  return <Redirect to={TAB_ROUTES[tab] ?? ROUTES.settingsCompetitors} />;
}
