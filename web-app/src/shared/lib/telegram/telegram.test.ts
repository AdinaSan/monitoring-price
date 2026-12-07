import { afterEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => {
  const safe = () => Object.assign(vi.fn(), { ifAvailable: vi.fn(), isAvailable: vi.fn() });
  return {
    miniApp: { setHeaderColor: safe(), setBackgroundColor: safe(), setBottomBarColor: safe() },
    closingBehavior: { enableConfirmation: safe(), disableConfirmation: safe() },
    swipeBehavior: { enableVertical: safe(), disableVertical: safe() },
    hapticFeedback: {
      impactOccurred: safe(),
      notificationOccurred: safe(),
      selectionChanged: safe(),
    },
    backButton: { show: safe(), hide: safe(), onClick: safe() },
    cloudStorage: {
      isSupported: vi.fn(),
      getItem: safe(),
      setItem: safe(),
    },
  };
});
vi.mock("@telegram-apps/sdk-react", () => sdk);

import { onBackButtonClick } from "./back-button";
import { applyChromeColors, setClosingConfirmation, setVerticalSwipes } from "./chrome";
import { readCloudItem, writeCloudItem } from "./cloud-storage";
import { haptics } from "./haptics";

afterEach(() => {
  vi.clearAllMocks();
});

describe("applyChromeColors", () => {
  it("красит шапку, фон и нижнюю панель переданными цветами", () => {
    applyChromeColors({ header: "#ffffff", background: "#f3f3f3", bottomBar: "#eeeeee" });
    expect(sdk.miniApp.setHeaderColor.ifAvailable).toHaveBeenCalledWith("#ffffff");
    expect(sdk.miniApp.setBackgroundColor.ifAvailable).toHaveBeenCalledWith("#f3f3f3");
    expect(sdk.miniApp.setBottomBarColor.ifAvailable).toHaveBeenCalledWith("#eeeeee");
  });
});

describe("подтверждение закрытия и свайпы", () => {
  it("переключает подтверждение закрытия", () => {
    setClosingConfirmation(true);
    expect(sdk.closingBehavior.enableConfirmation.ifAvailable).toHaveBeenCalledTimes(1);
    setClosingConfirmation(false);
    expect(sdk.closingBehavior.disableConfirmation.ifAvailable).toHaveBeenCalledTimes(1);
  });

  it("переключает вертикальные свайпы", () => {
    setVerticalSwipes(false);
    expect(sdk.swipeBehavior.disableVertical.ifAvailable).toHaveBeenCalledTimes(1);
    setVerticalSwipes(true);
    expect(sdk.swipeBehavior.enableVertical.ifAvailable).toHaveBeenCalledTimes(1);
  });
});

describe("haptics", () => {
  it("передаёт стиль и тип отклика в SDK", () => {
    haptics.impact("light");
    haptics.impact("medium");
    haptics.notify("success");
    haptics.notify("warning");
    haptics.notify("error");
    haptics.selection();
    expect(sdk.hapticFeedback.impactOccurred.ifAvailable.mock.calls).toEqual([
      ["light"],
      ["medium"],
    ]);
    expect(sdk.hapticFeedback.notificationOccurred.ifAvailable.mock.calls).toEqual([
      ["success"],
      ["warning"],
      ["error"],
    ]);
    expect(sdk.hapticFeedback.selectionChanged.ifAvailable).toHaveBeenCalledTimes(1);
  });
});

describe("onBackButtonClick", () => {
  it("вне Telegram (метод недоступен) возвращает пустую отписку", () => {
    sdk.backButton.onClick.isAvailable.mockReturnValue(false);
    const off = onBackButtonClick(() => undefined);
    expect(sdk.backButton.onClick).not.toHaveBeenCalled();
    expect(() => off()).not.toThrow();
  });

  it("в Telegram подписывает обработчик и возвращает отписку SDK", () => {
    const unsubscribe = vi.fn();
    sdk.backButton.onClick.isAvailable.mockReturnValue(true);
    sdk.backButton.onClick.mockReturnValue(unsubscribe);
    const handler = vi.fn();
    expect(onBackButtonClick(handler)).toBe(unsubscribe);
    expect(sdk.backButton.onClick).toHaveBeenCalledWith(handler);
  });
});

describe("CloudStorage", () => {
  it("читает значение, пустую строку считает отсутствием", async () => {
    sdk.cloudStorage.isSupported.mockReturnValue(true);
    sdk.cloudStorage.getItem.isAvailable.mockReturnValue(true);
    sdk.cloudStorage.getItem.mockResolvedValueOnce("uz").mockResolvedValueOnce("");
    expect(await readCloudItem("k")).toBe("uz");
    expect(await readCloudItem("k")).toBeNull();
  });

  it("недоступен или падает — возвращает null / false без исключений", async () => {
    sdk.cloudStorage.isSupported.mockReturnValue(false);
    expect(await readCloudItem("k")).toBeNull();
    expect(await writeCloudItem("k", "v")).toBe(false);

    sdk.cloudStorage.isSupported.mockReturnValue(true);
    sdk.cloudStorage.getItem.isAvailable.mockReturnValue(true);
    sdk.cloudStorage.getItem.mockRejectedValue(new Error("timeout"));
    expect(await readCloudItem("k")).toBeNull();
  });

  it("пишет значение", async () => {
    sdk.cloudStorage.isSupported.mockReturnValue(true);
    sdk.cloudStorage.setItem.isAvailable.mockReturnValue(true);
    sdk.cloudStorage.setItem.mockResolvedValue(undefined);
    expect(await writeCloudItem("k", "v")).toBe(true);
    expect(sdk.cloudStorage.setItem.mock.calls[0]?.slice(0, 2)).toEqual(["k", "v"]);
  });
});
