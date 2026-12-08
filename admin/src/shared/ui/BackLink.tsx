import { appIcons, cn, Icon } from "@pm/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";

interface BackLinkProps {
  to: string;
  children: ReactNode;
  className?: string;
}

/** «‹ Раздел» над заголовком страницы: зона нажатия 44px, одна и та же на всех вложенных экранах. */
export function BackLink({ to, children, className }: BackLinkProps) {
  return (
    <Link
      to={to}
      className={cn(
        "inline-flex min-h-tap items-center gap-1 self-start text-body-strong focus-visible:focus-ring print:hidden",
        className,
      )}
    >
      <Icon icon={appIcons.chevronLeft} />
      {children}
    </Link>
  );
}
