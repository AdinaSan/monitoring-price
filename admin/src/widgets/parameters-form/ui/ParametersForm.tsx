import { Banner, Card, CardContent, CardHeader, CardTitle } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useParameters } from "@/entities/system-setting";
import { useCanManageSettings } from "@/entities/session";
import { PARAMETER_GROUPS } from "@/shared/api";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { ParameterRow } from "./ParameterRow";

/** Параметры системы (AD-2.06, SettingsParams): группы карточками, у каждого параметра своё сохранение. Без `settings.manage` — только чтение. */
export function ParametersForm() {
  const { t } = useTranslation();
  const canManage = useCanManageSettings();
  const parameters = useParameters();

  if (parameters.isPending) return <RowsSkeleton size="card" />;
  if (parameters.error) {
    return (
      <QueryErrorState
        error={parameters.error}
        onRetry={() => void parameters.refetch()}
        variant="block"
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {canManage ? null : <Banner variant="info">{t("settings_common.read_only")}</Banner>}
      {PARAMETER_GROUPS.map((group) => {
        const items = parameters.data.filter((item) => item.group === group);
        if (items.length === 0) return null;
        return (
          <Card key={group} aria-label={t(`params.group_${group}`)}>
            <CardHeader>
              <CardTitle>{t(`params.group_${group}`)}</CardTitle>
            </CardHeader>
            <CardContent>
              {items.map((parameter) => (
                <ParameterRow key={parameter.key} parameter={parameter} canManage={canManage} />
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
