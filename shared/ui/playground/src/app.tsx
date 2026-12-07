import { useState } from "react";
import { Segment, UiProvider } from "../../src";
import { Showcase } from "./showcase";

/** Параметр адреса, по которому витрина рисуется внутри iframe нужной ширины. */
const FRAME_PARAM = "frame";

type Viewport = "mobile" | "desktop";

function isFrame(): boolean {
  return new URLSearchParams(window.location.search).has(FRAME_PARAM);
}

/**
 * Витрина внутри iframe: так медиазапросы (`md:`) и `useIsMobile` видят реальную ширину 390px,
 * и адаптивные обёртки открывают шторки, как на телефоне.
 */
function Shell() {
  const [viewport, setViewport] = useState<Viewport>("mobile");
  return (
    <div className="flex h-dvh flex-col bg-bg-page">
      <header className="flex flex-wrap items-center gap-4 border-b border-border bg-surface-1 px-4 py-2">
        <span className="text-body-strong">@pm/ui</span>
        <Segment
          aria-label="Viewport"
          value={viewport}
          onValueChange={setViewport}
          options={[
            { value: "mobile", label: "390" },
            { value: "desktop", label: "Desktop" },
          ]}
        />
      </header>
      <div className="flex min-h-0 flex-1 justify-center overflow-auto p-4">
        <iframe
          title="@pm/ui showcase"
          src={`?${FRAME_PARAM}`}
          className={
            viewport === "mobile"
              ? "h-full w-mobile-frame shrink-0 rounded-card border border-border bg-surface-1"
              : "h-full w-full rounded-card border border-border bg-surface-1"
          }
        />
      </div>
    </div>
  );
}

export function App() {
  if (isFrame()) {
    return (
      <UiProvider>
        <Showcase />
      </UiProvider>
    );
  }
  return <Shell />;
}
