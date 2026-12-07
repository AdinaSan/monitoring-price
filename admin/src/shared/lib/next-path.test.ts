import { describe, expect, it } from "vitest";
import { buildLoginPath, parseNextPath } from "./next-path";

describe("next-path", () => {
  it("пропускает только внутренние пути", () => {
    expect(parseNextPath("/review?tab=1")).toBe("/review?tab=1");
    expect(parseNextPath("//evil.example")).toBeNull();
    expect(parseNextPath("https://evil.example")).toBeNull();
    expect(parseNextPath("/login")).toBeNull();
    expect(parseNextPath(null)).toBeNull();
  });

  it("строит адрес входа с возвратом", () => {
    expect(buildLoginPath("/review?x=1")).toBe("/login?next=%2Freview%3Fx%3D1");
    expect(buildLoginPath("/")).toBe("/login");
  });
});
