import { Segment, type SegmentOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { PageTitle } from "@/shared/ui";
import { ParametersForm } from "@/widgets/parameters-form";
import { PromoTypesPanel } from "@/widgets/promo-types-panel";

const TAB_PARAM = "tab";
const TABS = ["parameters", "promo"] as const;
type Tab = (typeof TABS)[number];

function parseTab(value: string | null): Tab {
  return TABS.find((tab) => tab === value) ?? "parameters";
}

/** Параметры и типы промо (AD-2.06): две вкладки, выбранная хранится в `?tab=`. */
export function SettingsParametersPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get(TAB_PARAM));
  const options: SegmentOption<Tab>[] = [
    { value: "parameters", label: t("params.tab_parameters") },
    { value: "promo", label: t("params.tab_promo") },
  ];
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
      <PageTitle size="sub">{t("sections.settings_parameters")}</PageTitle>
      <Segment
        aria-label={t("sections.settings_parameters")}
        options={options}
        value={tab}
        onValueChange={selectTab}
        className="self-start"
      />
      {tab === "parameters" ? <ParametersForm /> : <PromoTypesPanel />}
    </div>
  );
}
