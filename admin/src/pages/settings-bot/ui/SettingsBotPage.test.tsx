import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { SettingsBotPage } from "./SettingsBotPage";

describe("Настройки → Телеграм-бот: статус бота (BOT-4.06)", () => {
  it("показывает тег «онлайн» и время последнего пульса", async () => {
    await renderSettingsScreen(<SettingsBotPage />);
    expect(await screen.findByText(t("bot_settings.status_online"))).toBeInTheDocument();
    expect(screen.getByText(/На связи:/)).toBeInTheDocument();
    expect(screen.queryByText(t("bot_settings.status_offline"))).not.toBeInTheDocument();
  });

  it("показывает «не в сети», когда бэкенд считает бота офлайн", async () => {
    vi.spyOn(currentTestAdminApi(), "getBotStatus").mockResolvedValue({
      online: false,
      last_seen_at: "2026-12-06T08:00:00.000Z",
      threshold_seconds: 180,
    });
    await renderSettingsScreen(<SettingsBotPage />);
    expect(await screen.findByText(t("bot_settings.status_offline"))).toBeInTheDocument();
    expect(screen.queryByText(t("bot_settings.status_online"))).not.toBeInTheDocument();
  });

  it("если бот ни разу не выходил на связь — «не в сети» и пояснение", async () => {
    vi.spyOn(currentTestAdminApi(), "getBotStatus").mockResolvedValue({
      online: false,
      last_seen_at: null,
      threshold_seconds: 180,
    });
    await renderSettingsScreen(<SettingsBotPage />);
    expect(await screen.findByText(t("bot_settings.status_offline"))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(t("bot_settings.never_seen")))).toBeInTheDocument();
  });
});
