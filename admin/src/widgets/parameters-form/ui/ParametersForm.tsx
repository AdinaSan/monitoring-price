import { Banner, Card } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCanManageSettings } from "@/entities/session";
import { useParameters } from "@/entities/system-setting";
import { ExpandRow, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { PARAMETER_SECTIONS, sectionItems, type ParameterSection } from "../model/sections";
import { ParameterRow } from "./ParameterRow";

/**
 * Параметры системы (AD-2.06): разделы списком, раскрыт один. У каждого параметра своё сохранение.
 * Без `settings.manage` — только чтение.
 */
export function ParametersForm() {
  const { t } = useTranslation();
  const canManage = useCanManageSettings();
  const parameters = useParameters();
  const [open, setOpen] = useState<ParameterSection | null>("collecting");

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
      <Card className="py-1 md:py-2">
        <ul>
          {PARAMETER_SECTIONS.map((section) => (
            <ExpandRow
              key={section}
              title={t(`params.section_${section}`)}
              summary={t(`params.section_${section}_about`)}
              open={open === section}
              onToggle={() => setOpen(open === section ? null : section)}
            >
              <div className="flex flex-col">
                {sectionItems(parameters.data, section).map((parameter) => (
                  <ParameterRow key={parameter.key} parameter={parameter} canManage={canManage} />
                ))}
              </div>
            </ExpandRow>
          ))}
        </ul>
      </Card>
    </div>
  );
}
