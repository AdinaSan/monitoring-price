/** Дерево строк с теми же ключами, что у `T`, но любыми значениями-строками. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };

/** `true`, если у `A` и `B` ровно одинаковый набор вложенных ключей; иначе `never`. */
export type SameKeys<A, B> = [Shape<A>] extends [Shape<B>]
  ? [Shape<B>] extends [Shape<A>]
    ? true
    : never
  : never;
