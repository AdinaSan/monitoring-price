import { cn } from "@pm/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import type { GuardedRoute } from "@/shared/config/access";
import { TEXT_LINK_CLASS } from "@/shared/ui";
import { useCanOpen } from "../model/use-can-open";

export interface EntityLinkProps {
  /** Текст ссылки; без права на раздел останется просто текстом. */
  children: ReactNode;
  className?: string;
}

interface GuardedLinkProps extends EntityLinkProps {
  route: GuardedRoute;
  to: string;
  /** Полное имя для скринридера, если видимый текст неоднозначен. */
  label?: string;
}

/** Ссылка на экран, который сотрудник может открыть; иначе — тот же текст без ссылки. */
export function GuardedLink({ route, to, label, className, children }: GuardedLinkProps) {
  if (!useCanOpen(route)) return <span className={className}>{children}</span>;
  return (
    <Link to={to} aria-label={label} className={cn(TEXT_LINK_CLASS, className)}>
      {children}
    </Link>
  );
}
