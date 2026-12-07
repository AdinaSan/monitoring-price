import type { ReactNode } from "react";

export interface SectionProps {
  id: string;
  title: ReactNode;
  children: ReactNode;
}

/** Блок витрины: заголовок `section-title` и содержимое на белой карточке. */
export function Section({ id, title, children }: SectionProps) {
  return (
    <section id={id} className="flex flex-col gap-3">
      <h2 className="text-section-title">{title}</h2>
      <div className="flex flex-col gap-6 rounded-card border border-border bg-surface-1 p-4 md:p-6">
        {children}
      </div>
    </section>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

export function Caption({ children }: { children: ReactNode }) {
  return <span className="text-label text-text-secondary">{children}</span>;
}
