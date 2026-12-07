import { Avatar as AvatarPrimitive } from "radix-ui";
import { cn } from "../lib/cn";
import { getInitials } from "../lib/initials";

const SIZE_CLASS = {
  sm: "size-avatar-sm text-caption",
  md: "size-avatar-md text-body",
  lg: "size-avatar-lg text-kpi",
} as const;

export interface AvatarProps {
  /** Имя и фамилия как в данных («Азиз Каримов» → «АК»). */
  name: string;
  /** Фото; пока грузится или при ошибке — инициалы. */
  src?: string;
  /** sm 28 (пузыри) · md 36 (таблицы) · lg 88 (профиль). */
  size?: keyof typeof SIZE_CLASS;
  /** Неактивный сотрудник: светлые инициалы на `surface-2`. */
  inactive?: boolean;
  className?: string;
}

/** Серый круг `surface-3` с инициалами `ink` или фото. */
export function Avatar({ name, src, size = "md", inactive = false, className }: AvatarProps) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-pill",
        inactive ? "bg-surface-2 text-text-secondary" : "bg-surface-3 text-ink",
        SIZE_CLASS[size],
        className,
      )}
    >
      {src ? (
        <AvatarPrimitive.Image src={src} alt={name} className="size-full object-cover" />
      ) : null}
      <AvatarPrimitive.Fallback aria-label={name} role="img">
        {getInitials(name)}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
