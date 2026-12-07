import { appIcons, IconButton, StatusTag, Switch, type MenuEntry } from "@pm/ui";
import { GripVertical } from "lucide-react";
import type { DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import type { PromoType } from "@/shared/api";
import { ArchivedTag, EntityMenu } from "@/shared/ui";

interface PromoTypeRowProps {
  type: PromoType;
  index: number;
  total: number;
  canManage: boolean;
  /** Перетаскивание мышью — только на десктопе. */
  draggable: boolean;
  onMove: (from: number, to: number) => void;
  onToggleVisible: (type: PromoType, visible: boolean) => void;
  onEdit: (type: PromoType) => void;
  onDelete: (type: PromoType) => void;
  onRestore: (type: PromoType) => void;
}

function nameOf(type: PromoType, locale: "ru" | "uz" | "en"): string {
  return { ru: type.name_ru, uz: type.name_uz, en: type.name_en }[locale];
}

/**
 * Строка типа промо: название, правило индекса, поля ввода, видимость в Mini App, порядок и меню.
 * Порядок меняется перетаскиванием за ручку (десктоп) и кнопками «выше» / «ниже» (доступно с клавиатуры и на телефоне).
 * Встроенный тип нельзя удалить или изменить — только скрыть.
 */
export function PromoTypeRow({
  type,
  index,
  total,
  canManage,
  draggable,
  onMove,
  onToggleVisible,
  onEdit,
  onDelete,
  onRestore,
}: PromoTypeRowProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const name = nameOf(type, locale);
  const archived = type.archived_at !== null;
  const extra: MenuEntry[] = [];
  const fields = type.input_fields.map((field) => t(`promo_types.field_${field}`)).join(", ");

  const dragProps = draggable
    ? {
        draggable: true,
        onDragStart: (event: DragEvent) => event.dataTransfer.setData("text/plain", String(index)),
        onDragOver: (event: DragEvent) => event.preventDefault(),
        onDrop: (event: DragEvent) => {
          event.preventDefault();
          const from = Number(event.dataTransfer.getData("text/plain"));
          if (Number.isInteger(from)) onMove(from, index);
        },
      }
    : {};

  return (
    <li
      className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface-1 p-3 md:p-4"
      {...dragProps}
    >
      {draggable ? (
        <GripVertical aria-hidden className="size-icon shrink-0 cursor-grab text-text-secondary" />
      ) : null}
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-body-strong break-words">{name}</p>
        <p className="text-label text-text-secondary">
          {t(`promo_types.rule_${type.index_rule}`)}
          {type.paid_qty !== null && type.free_qty !== null
            ? ` · ${type.paid_qty}+${type.free_qty}`
            : ""}
          {fields === "" ? "" : ` · ${fields}`}
        </p>
        <div className="mt-1 flex flex-wrap gap-1">
          {type.is_system ? (
            <StatusTag status="variant" icon={false}>
              {t("promo_types.builtin")}
            </StatusTag>
          ) : null}
          {archived ? <ArchivedTag /> : null}
        </div>
      </div>
      {archived ? null : (
        <label className="flex min-h-tap items-center gap-2 text-body">
          <Switch
            checked={type.is_visible}
            disabled={!canManage}
            onCheckedChange={(checked) => onToggleVisible(type, checked)}
            aria-label={`${t("promo_types.in_app")}: ${name}`}
          />
          <span>{t("promo_types.in_app")}</span>
        </label>
      )}
      {canManage && !archived ? (
        <div className="flex items-center">
          <IconButton
            icon={appIcons.chevronUp}
            label={`${t("promo_types.move_up")}: ${name}`}
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
          />
          <IconButton
            icon={appIcons.chevronDown}
            label={`${t("promo_types.move_down")}: ${name}`}
            disabled={index === total - 1}
            onClick={() => onMove(index, index + 1)}
          />
        </div>
      ) : null}
      {canManage ? (
        <EntityMenu
          name={name}
          archived={archived}
          onEdit={() => onEdit(type)}
          onArchive={() => onDelete(type)}
          onRestore={() => onRestore(type)}
          extra={extra}
          deleteLabel={t("promo_types.delete")}
          editDisabled={type.is_system}
          archiveDisabled={type.is_system}
        />
      ) : null}
    </li>
  );
}
