import { BARCODE_KINDS, toCanonicalEan, type BarcodeKind } from "./ean";
import "./browser-types";

/** Распознаёт штрихкод в текущем кадре видео; `null` — в кадре кода нет. */
export interface FrameDecoder {
  decode(video: HTMLVideoElement): Promise<string | null>;
}

function isBarcodeKind(value: string): value is BarcodeKind {
  return BARCODE_KINDS.some((kind) => kind === value);
}

/** Встроенный `BarcodeDetector` (Android WebView, Chrome); `null`, если его нет или он не знает EAN-13. */
async function createNativeDecoder(): Promise<FrameDecoder | null> {
  const Detector = window.BarcodeDetector;
  if (!Detector) return null;
  try {
    const supported = await Detector.getSupportedFormats();
    const formats = BARCODE_KINDS.filter((kind) => supported.includes(kind));
    if (!formats.includes("ean_13")) return null;
    const detector = new Detector({ formats });
    return {
      async decode(video) {
        const found = await detector.detect(video);
        for (const barcode of found) {
          const ean = isBarcodeKind(barcode.format)
            ? toCanonicalEan(barcode.rawValue, barcode.format)
            : null;
          if (ean) return ean;
        }
        return null;
      },
    };
  } catch {
    return null;
  }
}

/**
 * Распознаватель кадров: встроенный `BarcodeDetector`, а где его нет (iOS, Telegram Desktop) — zxing.
 * zxing подгружается отдельным чанком только в этом случае и в стартовый бандл не входит.
 */
export async function createFrameDecoder(): Promise<FrameDecoder> {
  const native = await createNativeDecoder();
  if (native) return native;
  const { createZxingDecoder } = await import("./zxing-decoder");
  return createZxingDecoder();
}
