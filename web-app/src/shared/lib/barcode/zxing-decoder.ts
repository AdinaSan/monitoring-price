// Глубокие импорты: в чанк попадают только читатели EAN/UPC, а не весь zxing (~15 КиБ gzip вместо ~100).
// Пути — внутренняя раскладка пакета, поэтому версия `@zxing/library` закреплена точно.
import BarcodeFormat from "@zxing/library/esm/core/BarcodeFormat";
import BinaryBitmap from "@zxing/library/esm/core/BinaryBitmap";
import DecodeHintType from "@zxing/library/esm/core/DecodeHintType";
import HybridBinarizer from "@zxing/library/esm/core/common/HybridBinarizer";
import MultiFormatUPCEANReader from "@zxing/library/esm/core/oned/MultiFormatUPCEANReader";
import RGBLuminanceSource from "@zxing/library/esm/core/RGBLuminanceSource";
import { toCanonicalEan, type BarcodeKind } from "./ean";
import type { FrameDecoder } from "./frame-decoder";

/** Доля кадра, в которой ищем код: полоса под рамкой видоискателя (по ширине и высоте). */
const CROP_WIDTH_SHARE = 0.9;
const CROP_HEIGHT_SHARE = 0.5;
/** Шире не нужно: штрихи EAN различимы, а распознавание остаётся быстрым на слабых телефонах. */
const MAX_DECODE_WIDTH_PX = 960;
/** Яркость по ITU-R BT.601 (в тысячных). */
const LUMA_RED = 299;
const LUMA_GREEN = 587;
const LUMA_BLUE = 114;
const LUMA_SCALE = 1000;
const RGBA_STRIDE = 4;

const KIND_BY_FORMAT = new Map<BarcodeFormat, BarcodeKind>([
  [BarcodeFormat.EAN_13, "ean_13"],
  [BarcodeFormat.EAN_8, "ean_8"],
  [BarcodeFormat.UPC_A, "upc_a"],
  [BarcodeFormat.UPC_E, "upc_e"],
]);

function luminance(image: ImageData): Uint8ClampedArray {
  const { data, width, height } = image;
  const out = new Uint8ClampedArray(width * height);
  for (let pixel = 0, offset = 0; pixel < out.length; pixel += 1, offset += RGBA_STRIDE) {
    const red = data[offset] ?? 0;
    const green = data[offset + 1] ?? 0;
    const blue = data[offset + 2] ?? 0;
    out[pixel] = (red * LUMA_RED + green * LUMA_GREEN + blue * LUMA_BLUE) / LUMA_SCALE;
  }
  return out;
}

/** Центральная полоса кадра в оттенках серого; `null`, пока у видео нет размера. */
function grabFrame(video: HTMLVideoElement, canvas: HTMLCanvasElement): ImageData | null {
  const { videoWidth, videoHeight } = video;
  if (videoWidth === 0 || videoHeight === 0) return null;
  const cropWidth = Math.round(videoWidth * CROP_WIDTH_SHARE);
  const cropHeight = Math.round(videoHeight * CROP_HEIGHT_SHARE);
  const scale = Math.min(1, MAX_DECODE_WIDTH_PX / cropWidth);
  canvas.width = Math.round(cropWidth * scale);
  canvas.height = Math.round(cropHeight * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(
    video,
    (videoWidth - cropWidth) / 2,
    (videoHeight - cropHeight) / 2,
    cropWidth,
    cropHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** Запасной распознаватель на zxing: кадр → полоса в оттенках серого → читатели EAN-13/EAN-8/UPC. */
export function createZxingDecoder(): FrameDecoder {
  const hints = new Map<DecodeHintType, unknown>([
    [DecodeHintType.POSSIBLE_FORMATS, [...KIND_BY_FORMAT.keys()]],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  const reader = new MultiFormatUPCEANReader(hints);
  const canvas = document.createElement("canvas");

  return {
    decode(video) {
      const frame = grabFrame(video, canvas);
      if (!frame) return Promise.resolve(null);
      try {
        const source = new RGBLuminanceSource(luminance(frame), frame.width, frame.height);
        const result = reader.decode(new BinaryBitmap(new HybridBinarizer(source)), hints);
        const kind = KIND_BY_FORMAT.get(result.getBarcodeFormat());
        return Promise.resolve(kind ? toCanonicalEan(result.getText(), kind) : null);
      } catch {
        // NotFound/Checksum/Format — в кадре нет читаемого кода, ждём следующий.
        return Promise.resolve(null);
      } finally {
        reader.reset();
      }
    },
  };
}
