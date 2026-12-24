import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

/** Раскрывает конкурента на экране «Конкуренты»: кнопка группы начинается с его названия. */
export async function openCompetitor(user: UserEvent, name: string): Promise<void> {
  const toggle = await screen.findByRole("button", {
    name: new RegExp(`^${name}`),
    expanded: false,
  });
  await user.click(toggle);
}
