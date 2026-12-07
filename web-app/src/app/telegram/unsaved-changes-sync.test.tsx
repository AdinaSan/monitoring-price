import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const facade = vi.hoisted(() => ({ setClosingConfirmation: vi.fn<(enabled: boolean) => void>() }));
vi.mock("@/shared/lib/telegram", () => facade);

import { useUnsavedChanges } from "@/shared/lib/unsaved-changes";
import { UnsavedChangesSync } from "./unsaved-changes-sync";

function Form({ dirty }: { dirty: boolean }) {
  useUnsavedChanges(dirty);
  return null;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("UnsavedChangesSync", () => {
  it("включает подтверждение закрытия, пока форма грязна, и выключает после", () => {
    render(<UnsavedChangesSync />);
    expect(facade.setClosingConfirmation).toHaveBeenLastCalledWith(false);

    const form = render(<Form dirty />);
    expect(facade.setClosingConfirmation).toHaveBeenLastCalledWith(true);

    form.rerender(<Form dirty={false} />);
    expect(facade.setClosingConfirmation).toHaveBeenLastCalledWith(false);
  });

  it("выключает подтверждение, когда форма уходит с экрана", () => {
    render(<UnsavedChangesSync />);
    const form = render(<Form dirty />);
    form.unmount();
    expect(facade.setClosingConfirmation).toHaveBeenLastCalledWith(false);
  });
});
