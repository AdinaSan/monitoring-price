import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChoiceGroup, Icon, Input, appIcons, type ChoiceOption } from "@pm/ui";
import type { AppRow } from "@/shared/api/contracts/collection";
import { PICK_LIMIT, analogCandidates } from "../model/scan-view";

export interface AnalogRowPickerProps {
  rows: readonly AppRow[];
  value: string | null;
  onValueChange: (rowId: string) => void;
}

/**
 * «Штрихкода нет в корзине. Привязать как аналог к SKU:» (макет ScanNotFound): поиск по SKU задания
 * (название, SAP, штрихкод) и выбор строки радиокнопкой.
 */
export function AnalogRowPicker({ rows, value, onValueChange }: AnalogRowPickerProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const candidates = analogCandidates(rows, query);
  const options: ChoiceOption[] = candidates.rows.map((row) => ({
    value: row.id,
    label: row.sku.name,
    meta: <span className="tnum">{t("app.sku.sap", { code: row.sku.code })}</span>,
  }));

  return (
    <div className="flex flex-col gap-2">
      <p className="text-body text-text-secondary">{t("app.scan.result.pick_hint")}</p>
      <div className="flex min-h-control-md items-center gap-2 overflow-hidden rounded-field border border-transparent bg-surface-2 px-3 text-text-secondary focus-within:border-ink focus-within:bg-surface-1">
        <Icon icon={appIcons.search} />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={t("app.scan.result.pick_search")}
          placeholder={t("app.scan.result.pick_search")}
          className="min-h-0 flex-1 rounded-none border-0 bg-transparent p-0 hover:bg-transparent focus:border-0 focus:bg-transparent"
        />
      </div>
      {options.length > 0 ? (
        <ChoiceGroup
          aria-label={t("app.scan.result.pick_hint")}
          options={options}
          value={value}
          onValueChange={onValueChange}
        />
      ) : (
        <p className="py-3 text-center text-body text-text-secondary">
          {t("app.scan.result.pick_empty")}
        </p>
      )}
      {candidates.truncated ? (
        <p className="text-label text-text-secondary">
          {t("app.scan.result.pick_more", { count: PICK_LIMIT })}
        </p>
      ) : null}
    </div>
  );
}
