import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@pm/ui";
import type { CameraStatus } from "../model/camera-status";
import { CameraNotice } from "./camera-notice";

export interface ViewfinderProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  onRetry: () => void;
  className?: string;
}

/**
 * Видоискатель (макет Scanner): видео с тыловой камеры, белая рамка под штрихкод с красной линией
 * и подсказка «на упаковку, а не на ценник». Без камеры — объяснение и ручной ввод ниже.
 */
export function Viewfinder({ videoRef, status, onRetry, className }: ViewfinderProps) {
  const { t } = useTranslation();
  const live = status === "starting" || status === "scanning";
  return (
    <div
      data-slot="viewfinder"
      role="group"
      aria-label={t("app.scan.viewfinder")}
      className={cn("relative min-h-60 overflow-hidden rounded-card bg-neutral-20", className)}
    >
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        aria-hidden
        className={cn("absolute inset-0 size-full object-cover", !live && "hidden")}
      />
      {live ? (
        <>
          <div
            aria-hidden
            className="absolute top-2/5 left-1/2 h-37.5 w-65 -translate-1/2 rounded-card border-3 border-on-ink"
          />
          <div
            aria-hidden
            className="absolute top-2/5 left-1/2 h-0.5 w-60 -translate-x-1/2 bg-brand-red"
          />
          <p className="absolute inset-x-4 top-4 rounded-card bg-ink px-3 py-2.5 text-center text-body text-on-ink">
            {t("app.scan.hint")}
          </p>
        </>
      ) : null}
      <CameraNotice status={status} onRetry={onRetry} />
    </div>
  );
}
