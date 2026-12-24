import { Button, cn } from "@pm/ui";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useOverflow } from "@/shared/lib/use-overflow";

/** Выше этого список не поднимает ряд карточек: дальше — прокрутка внутри и «Показать все». */
const MAX_HEIGHT_PX = 320;

/**
 * Длинный список виджета. С `lg`, где карточки стоят рядом, он просит не больше `MAX_HEIGHT_PX`, занимает
 * высоту ряда и прокручивается внутри; «Показать все» раскрывает его целиком. Уже `lg` — без ограничений.
 */
export function ScrollList({ label, children }: { label: string; children: ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { scrollerRef, contentRef, height, overflows } = useOverflow();
  const cut = overflows && !open;
  return (
    <div className="flex min-h-0 grow flex-col gap-1">
      <div
        ref={scrollerRef}
        role={cut ? "group" : undefined}
        aria-label={cut ? label : undefined}
        // Прокрутка доступна с клавиатуры, даже если внутри нет ссылок.
        tabIndex={cut ? 0 : undefined}
        style={open || height === 0 ? undefined : { flexBasis: Math.min(height, MAX_HEIGHT_PX) }}
        className={cn(
          "grow focus-visible:focus-ring-inset",
          open ? null : "lg:min-h-0 lg:overflow-y-auto",
          cut && "border-b border-border pr-2",
        )}
      >
        <div ref={contentRef} className="flex flex-col gap-4">
          {children}
        </div>
      </div>
      {cut || open ? (
        <Button
          variant="link"
          className="self-start"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? t("widgets.view.show_less") : t("widgets.view.show_all")}
        </Button>
      ) : null}
    </div>
  );
}
