import {
  diffFields,
  isSensitiveAuditKey,
  sanitizeAuditDiff,
} from './audit-diff';

describe('audit diff', () => {
  it.each([
    ['password', true],
    ['password_hash', true],
    ['passwordHash', true],
    ['token_hash', true],
    ['refreshToken', true],
    ['full_name', false],
    ['role', false],
  ])('treats %s as sensitive: %s', (key, expected) => {
    expect(isSensitiveAuditKey(key)).toBe(expected);
  });

  it('removes secrets at any depth', () => {
    expect(
      sanitizeAuditDiff({
        role: { old: 'manager', new: 'super' },
        password_hash: { old: 'a', new: 'b' },
        nested: [{ token: 'x', ip: '1.2.3.4' }],
      }),
    ).toEqual({
      role: { old: 'manager', new: 'super' },
      nested: [{ ip: '1.2.3.4' }],
    });
  });

  it('records only changed fields and compares arrays as sets', () => {
    const before: Record<string, unknown> = {
      role: 'manager',
      region_ids: ['b', 'a'],
      email: null,
    };
    const after: Record<string, unknown> = {
      role: 'approver',
      region_ids: ['a', 'b'],
      email: 'x@y.uz',
    };

    expect(diffFields(before, after, ['role', 'region_ids', 'email'])).toEqual({
      role: { old: 'manager', new: 'approver' },
      email: { old: null, new: 'x@y.uz' },
    });
  });
});
