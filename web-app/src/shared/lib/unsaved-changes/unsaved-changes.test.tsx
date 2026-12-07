import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useHasUnsavedChanges, useUnsavedChanges } from "./hooks";
import { unsavedChangesStore } from "./store";

afterEach(() => {
  unsavedChangesStore.reset();
});

describe("useUnsavedChanges", () => {
  it("отмечает форму грязной и снимает отметку при размонтировании", () => {
    const watcher = renderHook(() => useHasUnsavedChanges());
    const form = renderHook(({ dirty }) => useUnsavedChanges(dirty), {
      initialProps: { dirty: false },
    });
    expect(watcher.result.current).toBe(false);

    form.rerender({ dirty: true });
    expect(watcher.result.current).toBe(true);

    form.unmount();
    expect(watcher.result.current).toBe(false);
  });

  it("флаг держится, пока грязна хотя бы одна форма", () => {
    const watcher = renderHook(() => useHasUnsavedChanges());
    const first = renderHook(() => {
      useUnsavedChanges(true);
    });
    const second = renderHook(() => {
      useUnsavedChanges(true);
    });

    first.unmount();
    expect(watcher.result.current).toBe(true);
    act(() => second.unmount());
    expect(watcher.result.current).toBe(false);
  });
});
