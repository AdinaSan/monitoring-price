import { eq, or } from 'drizzle-orm';
import { ReserveMode, StoreRole } from '../../common/enums';
import { stores } from '../../database/schema';

/**
 * Маркет получает задание в начале волны: основной или резервный с режимом «вся корзина».
 * Резервный «только недостающие» (BE-2.18) ждёт, пока соберут основной.
 */
export const collectedFromStart = or(
  eq(stores.role, StoreRole.Primary),
  eq(stores.reserveMode, ReserveMode.Full),
);
