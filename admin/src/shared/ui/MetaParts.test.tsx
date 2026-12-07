import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MetaParts } from "./MetaParts";

describe("MetaParts", () => {
  it("склеивает части через «·» с неразрывным пробелом перед точкой, пустые части пропускает", () => {
    const { container } = render(
      <p>
        <MetaParts parts={["Самарканд", null, "Самаркандская обл.", "", "K201"]} />
      </p>,
    );
    expect(container.textContent).toBe("Самарканд · Самаркандская обл. · K201");
  });

  it("каждая часть — отдельный блок, который не рвётся внутри короткой фразы", () => {
    const { container } = render(
      <p>
        <MetaParts parts={["2 soat oldin", "12-dek gacha"]} />
      </p>,
    );
    const spans = container.querySelectorAll("span");
    expect(spans).toHaveLength(2);
    for (const span of spans) expect(span).toHaveClass("inline-block");
  });
});
