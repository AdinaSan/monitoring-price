/**
 * Типы веб-API, которых ещё нет в `lib.dom` TypeScript: Barcode Detection API (Chrome/Android WebView)
 * и фонарик камеры (`torch`, Image Capture). Обе возможности необязательны — код проверяет их наличие.
 */
export interface DetectedBarcode {
  rawValue: string;
  format: string;
}

export interface BarcodeDetectorInstance {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

export interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
  getSupportedFormats(): Promise<string[]>;
}

declare global {
  interface Window {
    /** Есть не во всех браузерах: в iOS WebView и Firefox — нет. */
    BarcodeDetector?: BarcodeDetectorConstructor;
  }
  interface MediaTrackCapabilities {
    torch?: boolean;
  }
  interface MediaTrackConstraintSet {
    torch?: ConstrainBoolean;
  }
}
