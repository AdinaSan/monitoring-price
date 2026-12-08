import { ChoiceGroup, matchesSearch, SELECT_SEARCH_THRESHOLD, type SelectOption } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SearchField } from "@/shared/ui";

interface RegionListProps {
  items: readonly SelectOption[];
  value: string;
  onValueChange: (value: string) => void;
}

/** Строки поиска пункта: подпись и названия на других языках. */
function searchTexts(item: SelectOption): string[] {
  const label = typeof item.label === "string" ? [item.label] : [];
  return [...label, ...(item.keywords ?? [])];
}

/**
 * Регион строками-радио внутри шторки меню (вложенная шторка не открывается).
 * Длинный список получает поле поиска над строками; выбранный регион виден всегда.
 */
export function RegionList({ items, value, onValueChange }: RegionListProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const searchable = items.length > SELECT_SEARCH_THRESHOLD;
  const found = new Set(
    items.filter((item) => matchesSearch(searchTexts(item), search)).map((item) => item.value),
  );
  const visible = items.filter((item) => item.value === value || found.has(item.value));

  return (
    <div className="flex flex-col gap-1">
      <span className="text-label text-text-secondary">{t("region.label")}</span>
      {searchable ? (
        <SearchField
          value={search}
          onChange={setSearch}
          label={t("region.search")}
          placeholder={t("select.search")}
        />
      ) : null}
      <ChoiceGroup
        aria-label={t("region.label")}
        options={visible}
        value={value}
        onValueChange={onValueChange}
      />
      {found.size === 0 ? (
        <p className="text-label text-text-secondary">{t("select.nothing_found")}</p>
      ) : null}
    </div>
  );
}
