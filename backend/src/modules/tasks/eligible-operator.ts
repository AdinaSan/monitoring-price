import { and, eq, exists, isNull, ne } from 'drizzle-orm';
import { UserRole, UserStatus } from '../../common/enums';
import type { DbExecutor } from '../../database/database.types';
import {
  cities,
  storeAssignments,
  userRegions,
  users,
} from '../../database/schema';

/** Оператор может собирать: роль оператора, не отключён и не в архиве. */
export function activeOperator() {
  return and(
    eq(users.role, UserRole.Operator),
    ne(users.status, UserStatus.Disabled),
    isNull(users.archivedAt),
  );
}

/**
 * Постоянный оператор маркета подходит для задания (Q-06, BE-2.09): оператор, не отключён,
 * не в архиве и работает в регионе маркета. Условие для LEFT JOIN `users` после
 * `store_assignments` и `cities`; не подошёл — задание остаётся свободным.
 */
export function eligibleOperator(executor: DbExecutor) {
  return and(
    eq(users.id, storeAssignments.operatorId),
    activeOperator(),
    exists(
      executor
        .select({ userId: userRegions.userId })
        .from(userRegions)
        .where(
          and(
            eq(userRegions.userId, users.id),
            eq(userRegions.regionId, cities.regionId),
          ),
        ),
    ),
  );
}
