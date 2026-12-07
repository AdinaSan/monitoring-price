import { UserRole } from '../common/enums';
import { uniqueViolationConstraint } from './pg-errors';
import { users } from './schema';
import {
  createMigratedTestDatabase,
  type MigratedTestDatabase,
} from './testing/pglite-database';

const DB_TIMEOUT_MS = 60_000;
const PHONE = '+998901234567';

describe('uniqueViolationConstraint', () => {
  let database: MigratedTestDatabase;

  beforeAll(async () => {
    database = await createMigratedTestDatabase();
  }, DB_TIMEOUT_MS);

  afterAll(async () => {
    await database.close();
  });

  it('names the violated unique index through the Drizzle error chain', async () => {
    const operator = { role: UserRole.Operator, fullName: 'A', phone: PHONE };
    await database.db.insert(users).values(operator);

    let caught: unknown;
    try {
      await database.db.insert(users).values(operator);
    } catch (error: unknown) {
      caught = error;
    }

    expect(uniqueViolationConstraint(caught)).toBe('users_phone_active_uq');
  });

  it('ignores other errors', () => {
    expect(uniqueViolationConstraint(new Error('boom'))).toBeUndefined();
    expect(
      uniqueViolationConstraint({ code: '23503', constraint: 'fk' }),
    ).toBeUndefined();
    expect(uniqueViolationConstraint(null)).toBeUndefined();
  });
});
