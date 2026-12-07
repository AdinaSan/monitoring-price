import { RouterProvider } from "react-router";
import { SystemStatePage } from "@/pages/system-state";
import { router } from "./router";
import { SessionGate } from "./session-gate";

export interface AppProps {
  /** Запущено внутри Telegram (или dev-мока). Иначе показываем «Откройте через Telegram». */
  inTelegram: boolean;
}

export function App({ inTelegram }: AppProps) {
  if (!inTelegram) return <SystemStatePage kind="outside-telegram" />;
  return (
    <SessionGate>
      <RouterProvider router={router} />
    </SessionGate>
  );
}
