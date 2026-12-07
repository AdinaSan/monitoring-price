import { Avatar } from "@pm/ui";
import type { OfficeUser } from "@/shared/api";

/** Аватар, ФИО и почта сотрудника (ячейка таблицы, карточка, шапка окон). */
export function StaffIdentity({ user }: { user: OfficeUser }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={user.full_name} size="md" inactive={user.status === "disabled"} />
      <span className="flex min-w-0 flex-col">
        <span className="text-body-strong break-words">{user.full_name}</span>
        <span className="text-label break-words text-text-secondary">
          {user.email ?? user.login}
        </span>
      </span>
    </span>
  );
}
