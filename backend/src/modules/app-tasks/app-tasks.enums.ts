/** Кнопка на карточке задания (макет Tasks). */
export enum AppTaskAction {
  Start = 'start',
  Continue = 'continue',
  Fix = 'fix',
  Open = 'open',
  Busy = 'busy',
}

/** Как задание попало к оператору (для Mini App; `self_picked` показывается как `free`). */
export enum AppTaskAssignment {
  Permanent = 'permanent',
  OneTime = 'one_time',
  Free = 'free',
}
