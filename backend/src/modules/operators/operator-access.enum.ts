/** Состояние доступа оператора для колонки «Доступ» (макеты Operators, OperatorProfile). */
export enum OperatorAccess {
  /** «Привязан к Telegram»: активен, вход выполнен. */
  Linked = 'linked',
  /** «Ожидает активации»: приглашён, ссылка действует. */
  AwaitingActivation = 'awaiting_activation',
  /** «Приглашение не отправлено»: приглашён, но действующей ссылки нет — нужен перевыпуск. */
  NoInvitation = 'no_invitation',
  /** «Отвязан»: доступ отключён офисом. */
  Unlinked = 'unlinked',
}
