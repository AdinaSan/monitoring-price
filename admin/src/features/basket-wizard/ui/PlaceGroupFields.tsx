import {
  appIcons,
  Checkbox,
  ChoiceCheckbox,
  ChoiceList,
  cn,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  IconButton,
  StatusTag,
} from "@pm/ui";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { placeCity } from "@/entities/location";
import { regionName } from "@/entities/region";
import type { Competitor } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { MetaParts } from "@/shared/ui";
import type { PlaceGroup, PlaceLine } from "../model/places";

/** Пояснение строки: куда идёт оператор или с чем сравниваем. */
function LineMeta({ line, competitor }: { line: PlaceLine; competitor: Competitor }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (line.type === "region") {
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {line.store ? t("basket_wizard.place_goes_to", { store: line.store.name }) : null}
        {line.hasPrimary ? null : (
          <StatusTag status="warning">{t("basket_wizard.place_no_primary")}</StatusTag>
        )}
      </span>
    );
  }
  const { store } = line;
  const city = placeCity(store, locale);
  if (competitor.kind === "chain") {
    return <MetaParts parts={[city, store.address, t("basket_wizard.place_separate")]} />;
  }
  return (
    <MetaParts
      parts={[
        city,
        store.our_store
          ? t("basket_wizard.place_compare", { store: store.our_store.code })
          : t("basket_wizard.place_compare_none"),
      ]}
    />
  );
}

interface PlaceGroupFieldsProps {
  group: PlaceGroup;
  selected: ReadonlySet<string>;
  onToggle: (keys: readonly string[], selected: boolean) => void;
}

/** Конкурент: флажок отмечает все его строки и раскрывает список регионов или маркетов. */
export function PlaceGroupFields({ group, selected, onToggle }: PlaceGroupFieldsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const id = useId();
  const { competitor, lines, hiddenStores } = group;
  const chosen = lines.filter((line) => selected.has(line.key)).length;
  const [open, setOpen] = useState(chosen > 0);
  const { name } = competitor;

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="border-t border-border first:border-t-0"
    >
      <div className="flex items-center gap-3 bg-surface-2 py-1 pr-1 pl-4">
        <Checkbox
          id={id}
          checked={chosen === 0 ? false : chosen === lines.length ? true : "indeterminate"}
          onCheckedChange={(next) => {
            onToggle(
              lines.map((line) => line.key),
              next === true,
            );
            if (next === true) setOpen(true);
          }}
        />
        <label
          htmlFor={id}
          className="flex min-h-tap min-w-0 flex-1 cursor-pointer items-center gap-3 py-1"
        >
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-0 text-body-strong break-words">{name}</span>
            <StatusTag status={competitor.kind === "bazaar" ? "promo" : "variant"} icon={false}>
              {t(`locations.kind_${competitor.kind}`)}
            </StatusTag>
          </span>
          <span className="shrink-0 text-body text-text-secondary tnum">
            {t("basket_wizard.count_of", { selected: chosen, total: lines.length })}
          </span>
        </label>
        <CollapsibleTrigger asChild>
          <IconButton
            icon={appIcons.chevronDown}
            label={t("basket_wizard.group_toggle", { name })}
            className={cn("transition-transform", open ? "" : "-rotate-90")}
          />
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent>
        <ChoiceList className="px-4" aria-label={name}>
          {lines.map((line) => (
            <ChoiceCheckbox
              key={line.key}
              label={line.type === "region" ? regionName(line.region, locale) : line.store.name}
              meta={<LineMeta line={line} competitor={competitor} />}
              checked={selected.has(line.key)}
              onCheckedChange={(next) => onToggle([line.key], next === true)}
            />
          ))}
        </ChoiceList>
        {hiddenStores > 0 ? (
          <p className="border-t border-border px-4 py-3 text-label text-text-secondary">
            {t("basket_wizard.places_limited", {
              shown: competitor.stores.length,
              total: competitor.stores_matched,
            })}
          </p>
        ) : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
