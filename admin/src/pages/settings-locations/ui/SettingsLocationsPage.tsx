import { Segment, type SegmentOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { PageTitle } from "@/shared/ui";
import { ChainsPanel } from "@/widgets/chains-panel";
import { OurStoresPanel } from "@/widgets/our-stores-panel";
import { RegionsPanel } from "@/widgets/regions-panel";
import { StoresPanel } from "@/widgets/stores-panel";

const TAB_PARAM = "tab";
const TABS = ["markets", "regions", "chains", "ours"] as const;
type Tab = (typeof TABS)[number];

function parseTab(value: string | null): Tab {
  return TABS.find((tab) => tab === value) ?? "markets";
}

/** Маркеты и регионы (AD-2.05) и наши магазины с парами (AD-2.08): вкладка хранится в `?tab=`. */
export function SettingsLocationsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get(TAB_PARAM));
  const options: SegmentOption<Tab>[] = TABS.map((value) => ({
    value,
    label: t(`locations.tab_${value}`),
  }));
  const selectTab = (next: Tab) =>
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.set(TAB_PARAM, next);
        return updated;
      },
      { replace: true },
    );

  return (
    <div className="flex flex-col gap-5">
      <PageTitle size="sub">{t("sections.settings_locations")}</PageTitle>
      <Segment
        aria-label={t("sections.settings_locations")}
        layout="grid"
        options={options}
        value={tab}
        onValueChange={selectTab}
        className="md:inline-flex md:self-start"
      />
      {tab === "markets" ? <StoresPanel /> : null}
      {tab === "regions" ? <RegionsPanel /> : null}
      {tab === "chains" ? <ChainsPanel /> : null}
      {tab === "ours" ? <OurStoresPanel /> : null}
    </div>
  );
}
