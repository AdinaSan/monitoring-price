/**
 * Состояние камеры сканера: `starting` — ждём поток и распознаватель; `scanning` — ищем код в кадре;
 * `denied` — доступ запрещён (пользователь, политика Telegram/WebView); `unavailable` — камеры нет,
 * она занята, страница не по HTTPS или WebView не даёт `getUserMedia`.
 */
export type CameraStatus = "starting" | "scanning" | "denied" | "unavailable";

/** Ошибки `getUserMedia`, которые значат «доступ запрещён», а не «камеры нет». */
const DENIED_ERRORS: readonly string[] = ["NotAllowedError", "SecurityError"];

/** Тыловая камера в разрешении, где штрихи EAN различимы; звук не нужен. */
export const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    facingMode: { ideal: "environment" },
    width: { ideal: 1280 },
    height: { ideal: 720 },
  },
};

/** Есть ли в этом окне API камеры (в WebView без HTTPS или старом Telegram его нет). */
export function hasCameraApi(): boolean {
  return "mediaDevices" in navigator && typeof navigator.mediaDevices.getUserMedia === "function";
}

export function cameraFailureStatus(error: unknown): CameraStatus {
  return error instanceof DOMException && DENIED_ERRORS.includes(error.name)
    ? "denied"
    : "unavailable";
}

/** Умеет ли трек камеры фонарик (Android Chrome/WebView; в iOS — нет). */
export function supportsTorch(track: MediaStreamTrack): boolean {
  try {
    return track.getCapabilities().torch === true;
  } catch {
    // Старые WebView без `getCapabilities`.
    return false;
  }
}
