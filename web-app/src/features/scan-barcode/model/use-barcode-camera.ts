import { useEffect, useRef, useState } from "react";
import { createFrameDecoder, type FrameDecoder } from "@/shared/lib/barcode";
import {
  CAMERA_CONSTRAINTS,
  cameraFailureStatus,
  hasCameraApi,
  supportsTorch,
  type CameraStatus,
} from "./camera-status";

/** Как часто пробуем распознать кадр, мс: чаще — греет слабые телефоны, реже — заметная задержка. */
const SCAN_INTERVAL_MS = 200;
/** Пауза после найденного кода, прежде чем искать снова (если экран не закрыл камеру), мс. */
const RESCAN_DELAY_MS = 1500;
/** Тот же код в кадре повторно не отдаём столько времени, мс: камера всё ещё смотрит на упаковку. */
const REPEAT_COOLDOWN_MS = 4000;

export interface UseBarcodeCameraParams {
  /** Камера работает, только пока сканер на экране и не открыт результат. */
  active: boolean;
  /** Найден штрихкод (каноническая форма EAN-8/EAN-13); тот же код повторно — не раньше чем через паузу. */
  onDetected: (ean: string) => void;
}

function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}

/**
 * Камера сканера (WA-7.01): тыловая камера в `<video>`, распознавание кадров встроенным
 * `BarcodeDetector` или zxing, фонарик, где он есть. Пока `active === false`, камера выключена.
 */
export function useBarcodeCamera({ active, onDetected }: UseBarcodeCameraParams) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const detected = useRef(onDetected);
  const [status, setStatus] = useState<CameraStatus>("starting");
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const cameraApi = hasCameraApi();

  useEffect(() => {
    detected.current = onDetected;
  });

  useEffect(() => {
    const video = videoRef.current;
    if (!active || !cameraApi || !video) return;
    let cancelled = false;
    // Флаг меняет очистка эффекта между `await`: читаем через функцию, а не сужением типа.
    const stopped = () => cancelled;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last: { ean: string; at: number } | null = null;

    const scan = async (decoder: FrameDecoder) => {
      if (stopped()) return;
      const ready = video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
      const ean = ready ? await decoder.decode(video).catch(() => null) : null;
      if (stopped()) return;
      const now = Date.now();
      const repeat = ean !== null && last?.ean === ean && now - last.at < REPEAT_COOLDOWN_MS;
      if (ean && !repeat) {
        last = { ean, at: now };
        detected.current(ean);
      }
      const pause = ean && !repeat ? RESCAN_DELAY_MS : SCAN_INTERVAL_MS;
      timer = setTimeout(() => void scan(decoder), pause);
    };

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
      } catch (error) {
        if (!stopped()) setStatus(cameraFailureStatus(error));
        return;
      }
      if (stopped()) {
        stopStream(stream);
        return;
      }
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      const track = stream.getVideoTracks()[0] ?? null;
      trackRef.current = track;
      setTorchSupported(track !== null && supportsTorch(track));
      const decoder = await createFrameDecoder().catch(() => null);
      if (stopped()) return;
      // Распознаватель не загрузился (нет связи, чанк недоступен) — остаётся ручной ввод.
      if (!decoder) {
        setStatus("unavailable");
        return;
      }
      setStatus("scanning");
      void scan(decoder);
    };

    void start();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stopStream(stream);
      video.srcObject = null;
      trackRef.current = null;
      setTorchOn(false);
    };
  }, [active, cameraApi, attempt]);

  const toggleTorch = async () => {
    const track = trackRef.current;
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  return {
    videoRef,
    status: cameraApi ? status : "unavailable",
    torch: { supported: torchSupported, on: torchOn, toggle: () => void toggleTorch() },
    /** Снова спросить камеру (после «Нет доступа» пользователь мог разрешить её в настройках). */
    retry: () => {
      setStatus("starting");
      setAttempt((value) => value + 1);
    },
  };
}
