import { appIcons, Button, Icon, IconButton, ResponsiveDialog } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cityName, useCities, useSetCityArchived } from "@/entities/location";
import { regionName } from "@/entities/region";
import { useCanManageSettings } from "@/entities/session";
import type { City, RegionAdmin } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ArchivedTag, ConfirmAction, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { CityForm } from "./CityForm";

const PAGE_SIZE = 100;

interface CitiesDialogProps {
  region: RegionAdmin;
  onClose: () => void;
}

/** Города региона: список со счётчиками маркетов, добавление, изменение, архив (суперадмин). */
export function CitiesDialog({ region, onClose }: CitiesDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canManage = useCanManageSettings();
  const cities = useCities({ region_id: region.id, status: "all", page_size: PAGE_SIZE });
  const archive = useSetCityArchived();
  const [editing, setEditing] = useState<City | "new" | null>(null);
  const [target, setTarget] = useState<City | null>(null);

  let body;
  if (editing) {
    body = (
      <CityForm
        regionId={region.id}
        city={editing === "new" ? null : editing}
        onDone={() => setEditing(null)}
      />
    );
  } else if (cities.isPending) {
    body = <RowsSkeleton />;
  } else if (cities.error) {
    body = <QueryErrorState error={cities.error} onRetry={() => void cities.refetch()} />;
  } else {
    body = (
      <div className="flex flex-col gap-4">
        {canManage ? (
          <Button variant="secondary" className="self-start" onClick={() => setEditing("new")}>
            <Icon icon={appIcons.add} />
            {t("locations.city_add")}
          </Button>
        ) : null}
        {cities.data.items.length === 0 ? (
          <p className="text-body text-text-secondary">{t("locations.cities_empty")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-card border border-border">
            {cities.data.items.map((city) => (
              <li key={city.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-body-strong break-words">{cityName(city, locale)}</p>
                  <p className="text-label text-text-secondary">
                    {t("locations.count_stores", { count: city.stores_count })} ·{" "}
                    {t("locations.count_our_stores", { count: city.our_stores_count })}
                  </p>
                </div>
                {city.archived_at ? <ArchivedTag /> : null}
                {canManage ? (
                  city.archived_at ? (
                    <Button
                      variant="secondary"
                      onClick={() => void archive.mutateAsync({ id: city.id, archived: false })}
                    >
                      {t("settings_common.restore")}
                    </Button>
                  ) : (
                    <div className="flex">
                      <IconButton
                        icon={appIcons.edit}
                        label={`${t("settings_common.edit")}: ${city.name_ru}`}
                        onClick={() => setEditing(city)}
                      />
                      <IconButton
                        icon={appIcons.delete}
                        label={`${t("settings_common.archive")}: ${city.name_ru}`}
                        onClick={() => setTarget(city)}
                      />
                    </div>
                  )
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <ConfirmAction
          open={target !== null}
          onClose={() => setTarget(null)}
          title={t("locations.city_archive_title", { name: target?.name_ru ?? "" })}
          description={t("locations.city_archive_text")}
          confirmLabel={t("settings_common.archive")}
          destructive
          successMessage={t("settings_common.archived_toast")}
          run={() =>
            target ? archive.mutateAsync({ id: target.id, archived: true }) : Promise.resolve()
          }
        />
      </div>
    );
  }

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={
        editing
          ? t(editing === "new" ? "locations.city_create" : "locations.city_edit")
          : t("locations.cities_title", { region: regionName(region, locale) })
      }
      closeLabel={t("header.close")}
      size="lg"
    >
      {body}
    </ResponsiveDialog>
  );
}
