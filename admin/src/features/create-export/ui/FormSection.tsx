import type { ReactNode } from "react";

interface FormSectionProps {
  title: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

/** Группа формы выгрузки: подпись сверху, под контролом — подсказка или ошибка. */
export function FormSection({ title, hint, error, children }: FormSectionProps) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="text-label text-text-secondary">{title}</h2>
      {children}
      {error ? (
        <p role="alert" className="text-label text-brand-red">
          {error}
        </p>
      ) : hint ? (
        <p className="text-label text-text-secondary">{hint}</p>
      ) : null}
    </section>
  );
}
