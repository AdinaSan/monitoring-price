import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeadingHint } from "./HeadingHint";

const TITLE = "В какой маркет идёт оператор";
const TEXT = "Оператор идёт в один филиал: его выбирает офис.";

function renderHint() {
  render(
    <HeadingHint title={TITLE} heading={<h1>Конкуренты</h1>}>
      <p>{TEXT}</p>
    </HeadingHint>,
  );
}

describe("подсказка у заголовка раздела", () => {
  it("скрыта, пока на заголовок не навели, и не занимает место на экране", () => {
    renderHint();
    expect(screen.getByRole("heading", { name: "Конкуренты" })).toBeInTheDocument();
    expect(screen.queryByText(TEXT)).toBeNull();
  });

  it("открывается наведением на сам заголовок и закрывается, когда курсор ушёл", async () => {
    renderHint();
    const heading = screen.getByRole("heading", { name: "Конкуренты" });
    fireEvent.pointerEnter(heading, { pointerType: "mouse" });
    expect(await screen.findByRole("dialog", { name: TITLE })).toHaveTextContent(TEXT);
    fireEvent.pointerLeave(heading, { pointerType: "mouse" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("у значка «i» есть понятное имя — для клавиатуры и телефона", () => {
    renderHint();
    expect(screen.getByRole("button", { name: TITLE })).toBeInTheDocument();
  });
});
