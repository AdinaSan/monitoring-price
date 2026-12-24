import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { vi } from "vitest";

/** Замораживает «сегодня», чтобы выбор дней в календаре не зависел от дня запуска; таймеры остаются настоящими. */
export function freezeToday(iso: string): void {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(iso) });
}

/** Открывает поле даты с подписью `label` и выбирает день, подпись которого содержит `day` («28 декабря»). */
export async function pickDate(user: UserEvent, label: string, day: string): Promise<void> {
  await user.click(screen.getByRole("button", { name: new RegExp(label) }));
  await user.click(await screen.findByRole("button", { name: new RegExp(`(^|\\D)${day}`) }));
}
