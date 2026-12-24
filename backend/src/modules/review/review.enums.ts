/** Причина возврата строки на доработку (макет Review: «Переснять фото», «Уточнить цену»…). */
export enum ReturnReason {
  Photo = 'photo',
  Price = 'price',
  Analog = 'analog',
  Other = 'other',
}

/** Фильтр строк в проверке маркета. */
export enum ReviewRowFilter {
  All = 'all',
  /** Только строки с предупреждениями («Только предупреждения»). */
  Warnings = 'warnings',
  /** Внесены оператором, офис ещё не принял и не вернул. */
  NotChecked = 'not_checked',
  Rework = 'rework',
}

/** Почему строку сейчас нельзя принять или вернуть (409 `CONFLICT`, `details.reason`). */
export enum RowReviewBlock {
  /** Маркет передан на утверждение — строки больше не меняются (ТЗ §3). */
  MarketSent = 'market_sent_to_approval',
  MarketApproved = 'market_approved',
  /** Оператор ещё не отметил строку — принимать и возвращать нечего. */
  RowNotMarked = 'row_not_marked',
  /** Строка уже на доработке. */
  AlreadyReturned = 'already_returned',
}

/** Почему маркет нельзя передать на утверждение (409 `CONFLICT`, `details.reason`). */
export enum SendBlock {
  /** Маркет не «Собрано» (в работе, на доработке, не начат). */
  NotCollected = 'not_collected',
  AlreadySent = 'already_sent',
  /** Есть строки «На доработке». */
  RowsInRework = 'rows_in_rework',
  /** Есть строки «Внимание», которые офис не принял и не вернул (Q-51). */
  RowsNeedAttention = 'rows_need_attention',
  /**
   * Неотмеченные SKU. В списке — только когда в маркете не отмечена ни одна строка; при передаче
   * и утверждении — причина 409, если офис не подтвердил `accept_not_marked` (Q-68, 25.12.2026).
   */
  RowsNotMarked = 'rows_not_marked',
}

/** Почему маркет нельзя утвердить. */
export enum ApproveBlock {
  NotSent = 'not_sent',
  AlreadyApproved = 'already_approved',
  /** Принцип четырёх глаз: утверждающий сам проверял строки или передал маркет (ТЗ §2). 403. */
  FourEyes = 'four_eyes',
}
