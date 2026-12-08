import {
  ADMIN_ROUTE_PREFIX,
  API_DEFAULT_VERSION,
  API_GLOBAL_PREFIX,
} from '../../common/constants/api.constants';
import { DAYS_PER_WEEK } from '../analytics/domain/period-weeks';

/** Контроллеры виджетов: `/api/v1/admin/widgets/...`. */
export const WIDGETS_ROUTE = 'widgets';

/** Полный путь эндпоинтов виджетов — для поля `endpoint` каталога. */
export const WIDGETS_API_PATH = `/${API_GLOBAL_PREFIX}/v${API_DEFAULT_VERSION}/${ADMIN_ROUTE_PREFIX}/${WIDGETS_ROUTE}`;

/** Сколько позиций показывают списочные виджеты (`limit`). */
export const WIDGET_LIMIT = { min: 1, max: 50, default: 10 } as const;

/** «К месяцу»: волна той же корзины не позже чем за 4 недели до текущей. */
export const MONTH_COMPARISON_DAYS = 4 * DAYS_PER_WEEK;
