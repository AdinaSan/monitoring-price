import { useId, type ComponentProps, type ReactNode, type Ref } from "react";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { cn } from "../lib/cn";
import { useSelectLabels } from "./select-labels";
import { optionText, type SelectOption } from "./select-option";

/** Поле мультивыбора как залитое поле кита: `surface-2`, рамка `ink` при открытии, `brand-red` при ошибке. */
const FIELD = [
  "flex min-h-control-md w-full flex-wrap items-center gap-1.5 rounded-field border border-transparent bg-surface-2 py-1 pr-1 pl-2",
  "hover:bg-surface-3 data-[state=open]:border-ink data-[state=open]:bg-surface-1",
  "has-[[data-slot=multi-select-button]:focus-visible]:focus-ring",
  "data-invalid:border-brand-red data-invalid:bg-surface-1",
  "data-disabled:text-text-tertiary data-disabled:hover:bg-surface-2",
].join(" ");

const CHIP =
  "inline-flex h-control-sm max-w-full min-w-0 items-center gap-1 rounded-pill bg-surface-1 pr-1 pl-3 text-label";

/** Крестик чипа: видимо 20px, зона нажатия расширена псевдоэлементом до 44px. */
const CHIP_REMOVE = [
  "relative grid size-icon shrink-0 cursor-pointer place-items-center rounded-pill text-text-secondary hover:text-ink",
  "after:absolute after:-inset-3 after:content-[''] focus-visible:focus-ring",
].join(" ");

/** Крестик исчезает вместе с чипом — фокус переходит на кнопку поля, а не теряется. */
function focusFieldButton(from: HTMLElement) {
  const button = from
    .closest("[data-slot=multi-select-field]")
    ?.querySelector("[data-slot=multi-select-button]");
  if (button instanceof HTMLElement) button.focus();
}

export interface MultiSelectTriggerProps<V extends string> extends Omit<
  ComponentProps<"button">,
  "value" | "children"
> {
  selected: readonly SelectOption<V>[];
  /** Сколько выбранных показать чипами; остальные — «+N». */
  maxChips: number;
  title: string;
  placeholder: ReactNode;
  open: boolean;
  invalid?: boolean | undefined;
  onRemove: (value: V) => void;
  /** Контейнер поля — якорь поповера (ширина и позиция списка). */
  fieldRef?: Ref<HTMLDivElement>;
  fieldClassName?: string | undefined;
}

/**
 * Поле мультивыбора: выбранные чипами с крестиком, «+N» для остальных, шеврон.
 * Чипы — соседи кнопки, а не её дети: интерактивное внутри кнопки недопустимо.
 */
export function MultiSelectTrigger<V extends string>({
  selected,
  maxChips,
  title,
  placeholder,
  open,
  invalid,
  disabled,
  onRemove,
  fieldRef,
  fieldClassName,
  className,
  ...buttonProps
}: MultiSelectTriggerProps<V>) {
  const labels = useSelectLabels();
  const labelId = useId();
  const summaryId = useId();
  const chips = selected.slice(0, maxChips);
  const hidden = selected.length - chips.length;
  const summary = selected.map((option) => optionText(option)).join(", ");

  return (
    <div
      ref={fieldRef}
      data-slot="multi-select-field"
      data-state={open ? "open" : "closed"}
      data-invalid={invalid ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      className={cn(FIELD, fieldClassName)}
    >
      {chips.map((option) => {
        const text = optionText(option);
        return (
          <span key={option.value} data-slot="multi-select-chip" className={CHIP}>
            <span className="min-w-0 truncate">{text}</span>
            <button
              type="button"
              disabled={disabled}
              aria-label={labels.remove(text)}
              className={CHIP_REMOVE}
              onClick={(event) => {
                focusFieldButton(event.currentTarget);
                onRemove(option.value);
              }}
            >
              <Icon icon={appIcons.close} size="xs" />
            </button>
          </span>
        );
      })}
      <button
        type="button"
        data-slot="multi-select-button"
        disabled={disabled}
        aria-labelledby={`${labelId} ${summaryId}`}
        aria-invalid={invalid ? true : undefined}
        className={cn(
          "flex min-h-control-sm min-w-12 flex-1 cursor-pointer items-center justify-between gap-2 rounded-field px-1 text-left text-item outline-none",
          "disabled:cursor-default",
          className,
        )}
        {...buttonProps}
      >
        <span id={labelId} className="sr-only">
          {title}
        </span>
        <span id={summaryId} className="min-w-0 truncate">
          {selected.length === 0 ? (
            <span className="text-text-secondary">{placeholder}</span>
          ) : (
            <>
              <span className="sr-only">{summary}</span>
              {hidden > 0 ? (
                <span aria-hidden className="text-body-strong text-text-secondary">
                  +{hidden}
                </span>
              ) : null}
            </>
          )}
        </span>
        <Icon icon={appIcons.chevronDown} className="shrink-0 text-text-secondary" />
      </button>
    </div>
  );
}
