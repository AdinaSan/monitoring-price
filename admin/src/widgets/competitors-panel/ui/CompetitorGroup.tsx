import {
  appIcons,
  Banner,
  Button,
  Card,
  cn,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Icon,
  StatusTag,
  toast,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSetChainArchived } from "@/entities/location";
import { regionName } from "@/entities/region";
import { describeError, type Competitor, type CompetitorPrimaryRegion } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ArchivedTag, EntityMenu } from "@/shared/ui";
import type { OpenDialog } from "../model/dialog-state";
import { conflictRegions } from "../model/store-status";
import { CompetitorStoreRow } from "./CompetitorStoreRow";

interface CompetitorGroupProps {
  competitor: Competitor;
  canManage: boolean;
  /** Раскрыть сразу: идёт поиск или выбран регион. */
  defaultOpen: boolean;
  onDialog: OpenDialog;
}

const conflictName = (region: CompetitorPrimaryRegion) => ({
  id: region.region_id,
  name_ru: region.region_name_ru,
  name_uz: region.region_name_uz,
  name_en: region.region_name_en,
});

/** Конкурент: вид, «цены разные», число маркетов, «+ Маркет»; внутри — его маркеты. */
export function CompetitorGroup({
  competitor,
  canManage,
  defaultOpen,
  onDialog,
}: CompetitorGroupProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const archive = useSetChainArchived();
  const conflicts = conflictRegions(competitor);
  const [open, setOpen] = useState(defaultOpen || conflicts.length > 0);
  const archived = competitor.archived_at !== null;
  const { stores, stores_matched: matched } = competitor;
  const restore = async () => {
    try {
      await archive.mutateAsync({ id: competitor.id, archived: false });
      toast.success(t("settings_common.restored_toast"));
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <Card className="gap-3 p-4">
        <div className="flex items-start gap-1">
          <CollapsibleTrigger className="flex min-h-tap min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-field text-left focus-visible:focus-ring">
            <Icon
              icon={appIcons.chevronDown}
              className={cn("shrink-0 transition-transform", open ? "" : "-rotate-90")}
            />
            <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <span className="min-w-0 text-body-strong break-words">{competitor.name}</span>
              <StatusTag status={competitor.kind === "bazaar" ? "promo" : "variant"} icon={false}>
                {t(`locations.kind_${competitor.kind}`)}
              </StatusTag>
              {competitor.prices_differ ? (
                <StatusTag status="unchecked" icon={false}>
                  {t("competitors.tag_prices_differ")}
                </StatusTag>
              ) : null}
              {archived ? <ArchivedTag /> : null}
              <span className="text-body text-text-secondary">
                {t("locations.count_stores", { count: matched })}
              </span>
            </span>
          </CollapsibleTrigger>
          {canManage && !archived ? (
            <Button
              variant="secondary"
              aria-label={t("competitors.add_store_label", { name: competitor.name })}
              onClick={() => onDialog({ kind: "add_stores", competitor })}
            >
              <Icon icon={appIcons.add} />
              <span className="max-sm:hidden">{t("competitors.add_store")}</span>
            </Button>
          ) : null}
          {canManage ? (
            <EntityMenu
              name={competitor.name}
              archived={archived}
              onEdit={() => onDialog({ kind: "edit_competitor", competitor })}
              onArchive={() => onDialog({ kind: "archive_competitor", competitor })}
              onRestore={() => void restore()}
            />
          ) : null}
        </div>
        {conflicts.map((region) => (
          <Banner key={region.region_id} variant="warning">
            {t("competitors.conflict", { region: regionName(conflictName(region), locale) })}
          </Banner>
        ))}
        <CollapsibleContent>
          {stores.length === 0 ? (
            <p className="border-t border-border pt-3 text-body text-text-secondary">
              {t("competitors.group_empty")}
            </p>
          ) : (
            <ul>
              {stores.map((store) => (
                <CompetitorStoreRow
                  key={store.id}
                  competitor={competitor}
                  store={store}
                  canManage={canManage}
                  onDialog={onDialog}
                />
              ))}
            </ul>
          )}
          {matched > stores.length ? (
            <p className="border-t border-border pt-3 text-label text-text-secondary">
              {t("competitors.stores_limited", { shown: stores.length, total: matched })}
            </p>
          ) : null}
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
