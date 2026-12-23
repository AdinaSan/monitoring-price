import { Segment, type SegmentOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { PageTitle } from "@/shared/ui";
import { OperatorsList } from "@/widgets/operators-list";
import { RolesMatrixView } from "@/widgets/roles-matrix";
import { StaffList } from "@/widgets/staff-list";

const TAB_PARAM = "tab";
const TABS = ["staff", "operators", "matrix"] as const;
type Tab = (typeof TABS)[number];

function parseTab(value: string | null): Tab {
  return TABS.find((tab) => tab === value) ?? "staff";
}

/** Роли и права доступа (Roles / RolesAssign / RolesMatrix): сотрудники офиса, операторы и матрица прав; вкладка — в `?tab=`. */
export function SettingsRolesPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get(TAB_PARAM));
  const options: SegmentOption<Tab>[] = [
    { value: "staff", label: t("staff.tab_staff") },
    { value: "operators", label: t("nav.operators") },
    { value: "matrix", label: t("staff.tab_matrix") },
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
      <PageTitle size="sub">{t("staff.title")}</PageTitle>
      <Segment
        aria-label={t("staff.title")}
        options={options}
        value={tab}
        onValueChange={selectTab}
        className="self-start"
      />
      {tab === "staff" ? <StaffList onOperatorCreated={() => selectTab("operators")} /> : null}
      {tab === "operators" ? <OperatorsList embedded /> : null}
      {tab === "matrix" ? <RolesMatrixView /> : null}
    </div>
  );
}
