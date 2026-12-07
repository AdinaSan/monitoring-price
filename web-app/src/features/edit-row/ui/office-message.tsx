import type { ReactNode } from "react";
import { Avatar } from "@pm/ui";
import { useDateFormatter } from "@/shared/i18n/use-locale";

export interface OfficeMessageProps {
  /** Подпись над сообщением («Комментарий отдела мониторинга», «Офис принял строку»). */
  title: string;
  /** Кто из офиса написал; без имени — безымянный аватар не показываем. */
  author: string | null;
  /** Когда написал (ISO 8601); `null` — время не показываем. */
  at: string | null;
  children: ReactNode;
}

/** Сообщение офиса в «пузыре» (макеты CardRework, CardThanks): аватар, имя, текст, время. */
export function OfficeMessage({ title, author, at, children }: OfficeMessageProps) {
  const formatDate = useDateFormatter();
  return (
    <div className="flex flex-col gap-1.5" data-slot="office-message">
      <span className="text-label text-text-secondary">{title}</span>
      <div className="flex items-start gap-2 rounded-card bg-surface-2 p-3">
        {author ? <Avatar name={author} size="sm" className="shrink-0" /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-body">
          {author ? <span className="text-body-strong">{author}</span> : null}
          <div className="flex flex-col gap-1 break-words">{children}</div>
          {at ? (
            <span className="self-end text-caption text-text-secondary tnum">
              {formatDate(at, "dateTime")}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
