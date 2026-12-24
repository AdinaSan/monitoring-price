import { appIcons, cn, Icon } from "@pm/ui";
import { useId, type ReactNode } from "react";

interface ExportStepProps {
  number: number;
  title: string;
  /** Что выбрано сейчас: видно в свёрнутой строке. */
  answer: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Один вопрос выгрузки: номер, название и текущий ответ; нажатие раскрывает выбор. */
export function ExportStep({ number, title, answer, open, onToggle, children }: ExportStepProps) {
  const contentId = useId();
  return (
    <li className="flex flex-col border-b border-border last:border-b-0">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? contentId : undefined}
          onClick={onToggle}
          className="flex min-h-tap w-full cursor-pointer items-center gap-3 rounded-tag py-4 text-left focus-visible:focus-ring"
        >
          <span
            aria-hidden
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full text-body-strong tnum",
              open ? "bg-ink text-on-ink" : "bg-surface-2 text-ink",
            )}
          >
            {number}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-body-strong">{title}</span>
            {open ? null : (
              <span className="text-body break-words text-text-secondary">{answer}</span>
            )}
          </span>
          <Icon
            icon={appIcons.chevronDown}
            className={cn("shrink-0 transition-transform", open ? "rotate-180" : "")}
          />
        </button>
      </h2>
      {open ? (
        <div id={contentId} className="flex flex-col gap-4 pb-5 sm:pl-11">
          {children}
        </div>
      ) : null}
    </li>
  );
}
