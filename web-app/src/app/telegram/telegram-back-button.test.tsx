import { act, render } from "@testing-library/react";
import { Link, MemoryRouter, Navigate, Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

const facade = vi.hoisted(() => ({
  showBackButton: vi.fn<() => void>(),
  hideBackButton: vi.fn<() => void>(),
  onBackButtonClick: vi.fn<(handler: () => void) => () => void>(),
}));
vi.mock("@/shared/lib/telegram", () => facade);

import { TelegramBackButton } from "./telegram-back-button";

function Where() {
  return <output data-testid="path">{useLocation().pathname}</output>;
}

function mountAt(entries: string[], index?: number) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={index}>
      <TelegramBackButton />
      <Where />
      <Routes>
        <Route path="*" element={<Link to="/tasks/1/skus">go</Link>} />
      </Routes>
    </MemoryRouter>,
  );
}

function clickBack(): void {
  const handler = facade.onBackButtonClick.mock.lastCall?.[0];
  if (!handler) throw new Error("onBackButtonClick не подписан");
  handler();
}

afterEach(() => {
  window.history.replaceState(null, "");
  vi.clearAllMocks();
});

describe("TelegramBackButton", () => {
  it("скрыта на корневом экране заданий", () => {
    mountAt(["/tasks"]);
    expect(facade.hideBackButton).toHaveBeenCalled();
    expect(facade.showBackButton).not.toHaveBeenCalled();
    expect(facade.onBackButtonClick).not.toHaveBeenCalled();
  });

  it("показана на вложенном экране", () => {
    mountAt(["/tasks/1/skus"]);
    expect(facade.showBackButton).toHaveBeenCalled();
    expect(facade.hideBackButton).not.toHaveBeenCalled();
  });

  it("ведёт на шаг назад по истории", () => {
    const view = mountAt(["/tasks", "/tasks/1/skus"], 1);
    // У второй записи истории есть собственный ключ, поэтому «назад» — это шаг по истории.
    act(clickBack);
    expect(view.getByTestId("path").textContent).toBe("/tasks");
  });

  it("при глубокой ссылке без истории ведёт к списку заданий", () => {
    const view = mountAt(["/tasks/1/skus"]);
    act(clickBack);
    expect(view.getByTestId("path").textContent).toBe("/tasks");
  });

  it("запуск по ссылке из бота: после перехода с заменой «назад» ведёт к заданиям, а не в никуда", () => {
    // Роутер браузера помечает первую запись номером 0; переход с заменой номер не меняет.
    window.history.replaceState({ idx: 0 }, "");
    const view = render(
      <MemoryRouter initialEntries={["/"]}>
        <TelegramBackButton />
        <Where />
        <Routes>
          <Route path="/" element={<Navigate to="/tasks/1/skus" replace />} />
          <Route path="*" element={null} />
        </Routes>
      </MemoryRouter>,
    );
    expect(view.getByTestId("path").textContent).toBe("/tasks/1/skus");
    act(clickBack);
    expect(view.getByTestId("path").textContent).toBe("/tasks");
  });

  it("если в истории есть прошлый экран, «назад» шагает по истории", () => {
    window.history.replaceState({ idx: 2 }, "");
    const view = mountAt(["/tasks", "/tasks/1/skus"], 1);
    act(clickBack);
    expect(view.getByTestId("path").textContent).toBe("/tasks");
  });
});
