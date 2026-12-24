import { useState } from "react";
import { useSession } from "@/entities/session";
import { DASHBOARD_ANALYTICS_STORAGE_KEY } from "@/shared/config/dashboard";

const OPEN = "open";
const CLOSED = "closed";

function readOpen(key: string): boolean {
  try {
    return localStorage.getItem(key) === OPEN;
  } catch {
    return false; // хранилище недоступно (приватный режим, запрет cookies)
  }
}

function writeOpen(key: string, open: boolean): void {
  try {
    localStorage.setItem(key, open ? OPEN : CLOSED);
  } catch {
    // без хранилища состояние живёт до перезагрузки
  }
}

/** Открыта ли секция «Графики и виджеты»: по умолчанию свёрнута, выбор запоминается для сотрудника. */
export function useAnalyticsOpen() {
  const { id } = useSession();
  const key = `${DASHBOARD_ANALYTICS_STORAGE_KEY}:${id}`;
  const [open, setOpen] = useState(() => readOpen(key));
  const change = (next: boolean) => {
    setOpen(next);
    writeOpen(key, next);
  };
  return { open, setOpen: change };
}
