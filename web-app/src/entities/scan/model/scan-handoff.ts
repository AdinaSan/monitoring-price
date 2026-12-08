import { z } from "zod";
import { eanSchema, scanAnalogSchema, type ScanAnalog } from "@/shared/api/contracts/scan";

/**
 * Что сканер передаёт карточке SKU (состояние перехода роутера, не адрес): карточка открывается
 * в режиме «Аналог» с этим штрихкодом и, если сервер их знает, с заполненными полями аналога.
 */
export interface ScanHandoff {
  ean: string;
  analog: ScanAnalog | null;
}

const handoffStateSchema = z.object({
  scan: z.object({ ean: eanSchema, analog: scanAnalogSchema.nullable() }),
});

/** Состояние перехода в карточку из сканера. */
export function scanHandoffState(handoff: ScanHandoff): { scan: ScanHandoff } {
  return { scan: handoff };
}

/** Передача от сканера из `location.state`; `null` — карточку открыли не из сканера. */
export function readScanHandoff(state: unknown): ScanHandoff | null {
  const parsed = handoffStateSchema.safeParse(state);
  return parsed.success ? parsed.data.scan : null;
}
