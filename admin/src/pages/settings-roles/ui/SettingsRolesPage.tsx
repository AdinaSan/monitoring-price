import { Segment, type SegmentOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { canOpenRoute, useSession } from "@/entities/session";
import { ROUTES } from "@/shared/config/routes";
import { PageTitle } from "@/shared/ui";
import { RolesMatrixView } from "@/widgets/roles-matrix";
import { StaffList } from "@/widgets/staff-list";

const TAB_PARAM = "tab";
const TABS = ["staff", "matrix"] as const;
type Tab = (typeof TABS)[number];

function parseTab(value: string | null): Tab {
  return TABS.find((tab) => tab === value) ?? "staff";
}

/** Роли и права доступа (Roles / RolesAssign / RolesMatrix): сотрудники офиса и матрица прав; вкладка — в `?tab=`. */
export function SettingsRolesPage() {
  const { t } = useTranslation();
  const me = useSession();
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get(TAB_PARAM));
  const options: SegmentOption<Tab>[] = [
    { value: "staff", label: t("staff.tab_staff") },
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle size="sub" className="flex-1 basis-80">
          {t("staff.title")}
        </PageTitle>
        {canOpenRoute(me, ROUTES.operators) ? (
          <Link
            to={ROUTES.operators}
            className="text-body-strong underline underline-offset-3 focus-visible:focus-ring"
          >
            {t("staff.to_operators")}
          </Link>
        ) : null}
      </div>
      <Segment
        aria-label={t("staff.title")}
        options={options}
        value={tab}
        onValueChange={selectTab}
        className="self-start"
      />
      {tab === "staff" ? <StaffList /> : <RolesMatrixView />}
    </div>
  );
}
