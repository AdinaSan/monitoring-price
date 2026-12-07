import {
  appIcons,
  Button,
  Card,
  Icon,
  ResponsiveSelect,
  StatusTag,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useIsMobile,
  type SelectOption,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRegionsAdmin, useSetRegionArchived } from "@/entities/location";
import { regionName } from "@/entities/region";
import { useCanManageSettings } from "@/entities/session";
import { CitiesDialog, RegionDialog } from "@/features/edit-location";
import type { LocationStatus, RegionAdmin } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ArchivedTag, ConfirmAction, EntityMenu, ListState } from "@/shared/ui";

const STATUSES: readonly LocationStatus[] = ["active", "all", "archived"];

type Dialog =
  | { kind: "edit"; region: RegionAdmin | null }
  | { kind: "cities"; region: RegionAdmin }
  | { kind: "archive"; region: RegionAdmin };

function isStatus(value: string): value is LocationStatus {
  return STATUSES.some((status) => status === value);
}

/** Регионы (AD-2.05): коды, названия RU/UZ/EN, счётчики городов, маркетов и наших магазинов; города; создание, изменение, архив. */
export function RegionsPanel() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isMobile = useIsMobile();
  const canManage = useCanManageSettings();
  const [status, setStatus] = useState<LocationStatus>("active");
  const regions = useRegionsAdmin(status);
  const archive = useSetRegionArchived();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const archiving = dialog?.kind === "archive" ? dialog.region : null;
  const options: SelectOption[] = STATUSES.map((value) => ({
    value,
    label: t(`settings_common.archive_${value}`),
  }));

  const menu = (region: RegionAdmin) =>
    canManage ? (
      <EntityMenu
        name={regionName(region, locale)}
        archived={region.archived_at !== null}
        onEdit={() => setDialog({ kind: "edit", region })}
        onArchive={() => setDialog({ kind: "archive", region })}
        onRestore={() => void archive.mutateAsync({ id: region.id, archived: false })}
        extra={[
          {
            id: "cities",
            label: t("locations.cities_open"),
            icon: appIcons.store,
            onSelect: () => setDialog({ kind: "cities", region }),
          },
        ]}
      />
    ) : (
      <Button variant="secondary" onClick={() => setDialog({ kind: "cities", region })}>
        {t("locations.cities_open")}
      </Button>
    );
  const tags = (region: RegionAdmin) => (
    <>
      {region.archived_at ? <ArchivedTag /> : null}
      {region.archived_at === null && region.stores_count === 0 ? (
        <StatusTag status="warning">{t("locations.no_stores")}</StatusTag>
      ) : null}
    </>
  );

  return (
    <section className="flex flex-col gap-4" aria-label={t("locations.tab_regions")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-64">
          <ResponsiveSelect
            title={t("locations.filter_status")}
            placeholder={t("settings_common.archive_active")}
            options={options}
            value={status}
            onValueChange={(next) => isStatus(next) && setStatus(next)}
          />
        </div>
        {canManage ? (
          <Button onClick={() => setDialog({ kind: "edit", region: null })}>
            <Icon icon={appIcons.add} />
            {t("locations.region_add")}
          </Button>
        ) : null}
      </div>
      <ListState
        isPending={regions.isPending}
        error={regions.error}
        onRetry={() => void regions.refetch()}
        items={regions.data}
        isFiltered={status !== "active"}
        onReset={() => setStatus("active")}
        emptyTitle={t("locations.regions_empty_title")}
        emptyText={t("locations.regions_empty_text")}
        emptyAction={null}
      >
        {(items) =>
          isMobile ? (
            <ul className="flex flex-col gap-3">
              {items.map((region) => (
                <li key={region.id}>
                  <Card className="gap-3 p-4">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-body-strong break-words">{regionName(region, locale)}</p>
                        <p className="text-label text-text-secondary">{region.code}</p>
                      </div>
                      {menu(region)}
                    </div>
                    <div className="flex flex-wrap gap-2">{tags(region)}</div>
                    <p className="text-body text-text-secondary">
                      {t("locations.count_cities", { count: region.cities_count })} ·{" "}
                      {t("locations.count_stores", { count: region.stores_count })} ·{" "}
                      {t("locations.count_our_stores", { count: region.our_stores_count })}
                    </p>
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            <TableCard className="relative">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("locations.col_region")}</TableHead>
                    <TableHead>{t("locations.col_code")}</TableHead>
                    <TableHead numeric>{t("locations.col_cities")}</TableHead>
                    <TableHead numeric>{t("locations.col_stores")}</TableHead>
                    <TableHead numeric>{t("locations.col_our_stores")}</TableHead>
                    <TableHead>
                      <span className="sr-only">{t("settings_common.actions")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((region) => (
                    <TableRow key={region.id} inactive={region.archived_at !== null}>
                      <TableCell>
                        <p className="text-body-strong">{regionName(region, locale)}</p>
                        <div className="mt-1 flex flex-wrap gap-1">{tags(region)}</div>
                      </TableCell>
                      <TableCell>{region.code}</TableCell>
                      <TableCell numeric>{region.cities_count}</TableCell>
                      <TableCell numeric>{region.stores_count}</TableCell>
                      <TableCell numeric>{region.our_stores_count}</TableCell>
                      <TableCell className="text-right">{menu(region)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableCard>
          )
        }
      </ListState>
      {dialog?.kind === "edit" ? <RegionDialog region={dialog.region} onClose={close} /> : null}
      {dialog?.kind === "cities" ? <CitiesDialog region={dialog.region} onClose={close} /> : null}
      <ConfirmAction
        open={dialog?.kind === "archive"}
        onClose={close}
        title={t("locations.region_archive_title", {
          name: archiving ? regionName(archiving, locale) : "",
        })}
        description={t("locations.region_archive_text")}
        confirmLabel={t("settings_common.archive")}
        destructive
        successMessage={t("settings_common.archived_toast")}
        run={() =>
          archiving ? archive.mutateAsync({ id: archiving.id, archived: true }) : Promise.resolve()
        }
      />
    </section>
  );
}
