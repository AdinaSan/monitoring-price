import { Avatar } from "@pm/ui";
import type { Operator } from "@/shared/api";
import { formatPhone } from "../model/phone";

/** Аватар, ФИО и телефон оператора (ячейка таблицы, карточка, шапка окон). */
export function OperatorIdentity({ operator }: { operator: Operator }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={operator.full_name} size="md" inactive={operator.status === "disabled"} />
      <span className="flex min-w-0 flex-col">
        <span className="text-body-strong break-words">{operator.full_name}</span>
        <span className="text-label whitespace-nowrap tnum text-text-secondary">
          {formatPhone(operator.phone)}
        </span>
      </span>
    </span>
  );
}
