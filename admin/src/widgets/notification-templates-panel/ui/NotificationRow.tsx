import { Button, cn, Checkbox } from "@pm/ui";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { NotificationTemplate } from "@/shared/api";

interface NotificationRowProps {
  template: NotificationTemplate;
  selected: boolean;
  /** Переключатель доступен только с правом `settings.manage` и только у уведомлений, которые можно выключить. */
  canToggle: boolean;
  onToggle: (template: NotificationTemplate, isEnabled: boolean) => void;
  onShow: (template: NotificationTemplate) => void;
}

/** Строка уведомления: включено / выключено, название с пояснением и «Показать» — пример сообщения справа. */
export function NotificationRow({
  template,
  selected,
  canToggle,
  onToggle,
  onShow,
}: NotificationRowProps) {
  const { t } = useTranslation();
  const id = useId();
  const name = t(`notif_templates.events.${template.event}.name`);
  return (
    <li
      data-selected={selected || undefined}
      className={cn(
        "flex min-h-control-lg items-center gap-3 border-b border-border px-4 py-2 last:border-b-0",
        "data-selected:bg-surface-2",
      )}
    >
      <Checkbox
        id={id}
        aria-label={name}
        checked={template.is_enabled}
        disabled={!canToggle || !template.can_disable}
        onCheckedChange={(checked) => onToggle(template, checked === true)}
      />
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer text-body">
        {name}
        <span className="block text-label text-text-secondary">
          {t(`notif_templates.events.${template.event}.hint`)}
          {template.can_disable ? null : ` ${t("notif_templates.always_on")}`}
        </span>
      </label>
      <Button
        variant="link"
        className="shrink-0 text-label"
        aria-pressed={selected}
        aria-label={`${t("notif_templates.show")}: ${name}`}
        onClick={() => onShow(template)}
      >
        {t("notif_templates.show")}
      </Button>
    </li>
  );
}
