import type {
  DashboardAttention,
  DashboardAttentionQuery,
  DashboardLive,
  DashboardLiveQuery,
  DashboardMatrix,
  DashboardNow,
  DashboardNowQuery,
  DashboardQuery,
  DashboardSummary,
} from "./types-dashboard";

/** Дашборд (`Admin · Dashboard`, право `dashboard.view`). */
export interface DashboardApi {
  /** `GET /admin/dashboard/now`: что сделать сегодня и идущие сборы; от выбора недели не зависит. */
  getDashboardNow: (query: DashboardNowQuery) => Promise<DashboardNow>;
  /** `GET /admin/dashboard`: ход недели волн; `wave: null` — волн ещё нет («Волна ещё не началась»). */
  getDashboard: (query: DashboardQuery) => Promise<DashboardSummary>;
  /** `GET /admin/dashboard/matrix`: статусы заданий «маркет × корзина». */
  getDashboardMatrix: (query: DashboardQuery) => Promise<DashboardMatrix>;
  /** `GET /admin/dashboard/attention`: строки «Внимание» и маркеты, требующие решения офиса. */
  getDashboardAttention: (query: DashboardAttentionQuery) => Promise<DashboardAttention>;
  /** `GET /admin/dashboard/live`: операторы в маркетах сейчас, со сроком автоосвобождения. */
  getDashboardLive: (query: DashboardLiveQuery) => Promise<DashboardLive>;
  /** `POST /admin/tasks/{id}/unlock` (204, `operators.manage`): снять блокировку; повтор безопасен. */
  unlockTask: (taskId: string) => Promise<void>;
}
