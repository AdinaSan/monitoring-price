import { appIcons, IconButton, ResponsiveMenu, type MenuEntry } from "@pm/ui";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { stepSize, type MoveDirection, type SizeStep } from "@/entities/widget";
import type { WidgetSize } from "@/shared/api";

interface WidgetActionsProps {
  title: string;
  size: WidgetSize;
  sizes: readonly WidgetSize[];
  isFirst: boolean;
  isLast: boolean;
  onMove: (direction: MoveDirection) => void;
  onResize: (size: WidgetSize) => void;
  onSettings: () => void;
  onRemove: () => void;
}

const STEPS = ["narrower", "wider"] as const satisfies readonly SizeStep[];

/**
 * Действия прямо на карточке: «Уже / Шире» и меню «⋯». Меню видно всегда, а кнопки ширины мышью появляются
 * при наведении или фокусе (на сенсорном экране — всегда). Уже `lg` ширина на вид не влияет — там размер
 * есть только в меню.
 */
export function WidgetActions({
  title,
  size,
  sizes,
  isFirst,
  isLast,
  onMove,
  onResize,
  onSettings,
  onRemove,
}: WidgetActionsProps) {
  const { t } = useTranslation();
  const stepsRef = useRef<HTMLDivElement>(null);
  const sizeName = (value: WidgetSize) => t(`widgets.size.${value}`).toLocaleLowerCase();

  const resize = (step: SizeStep, next: WidgetSize) => {
    onResize(next);
    if (stepSize(sizes, next, step) !== null) return;
    // Кнопка у края выключится и потеряет фокус — переводим его на соседнюю.
    const other = STEPS.find((item) => item !== step);
    stepsRef.current?.querySelector<HTMLButtonElement>(`[data-step="${other ?? ""}"]`)?.focus();
  };

  const items: MenuEntry[] = [
    {
      id: "settings",
      label: t("widgets.customize"),
      icon: appIcons.settings,
      onSelect: onSettings,
    },
    {
      id: "up",
      label: t("widgets.move_up"),
      icon: appIcons.chevronUp,
      disabled: isFirst,
      onSelect: () => onMove("up"),
    },
    {
      id: "down",
      label: t("widgets.move_down"),
      icon: appIcons.chevronDown,
      disabled: isLast,
      onSelect: () => onMove("down"),
    },
    { type: "separator", id: "sizes" },
    ...sizes.map((option) => ({
      id: option,
      label: t("widgets.size_option", { size: sizeName(option) }),
      icon: option === size ? appIcons.check : undefined,
      disabled: option === size,
      onSelect: () => onResize(option),
    })),
    { type: "separator", id: "danger" },
    {
      id: "remove",
      label: t("widgets.remove"),
      icon: appIcons.delete,
      destructive: true,
      onSelect: onRemove,
    },
  ];

  return (
    <div
      role="group"
      aria-label={t("widgets.toolbar", { title })}
      className="-my-2 -mr-2 flex shrink-0 items-center"
    >
      <div
        ref={stepsRef}
        className="hidden items-center transition-opacity lg:flex pointer-fine:opacity-0 pointer-fine:group-focus-within/widget:opacity-100 pointer-fine:group-hover/widget:opacity-100"
      >
        {STEPS.map((step) => {
          const next = stepSize(sizes, size, step);
          const action = t(`widgets.${step}`);
          return (
            <IconButton
              key={step}
              data-step={step}
              icon={appIcons[step]}
              label={`${action}: ${title}`}
              title={
                next
                  ? t("widgets.step_to", { action, size: sizeName(next) })
                  : t(`widgets.${step}_end`)
              }
              disabled={next === null}
              onClick={() => next && resize(step, next)}
            />
          );
        })}
      </div>
      <ResponsiveMenu
        title={title}
        aria-label={t("widgets.toolbar", { title })}
        align="end"
        trigger={<IconButton icon={appIcons.more} label={t("widgets.toolbar", { title })} />}
        items={items}
      />
    </div>
  );
}
