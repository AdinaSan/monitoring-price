import { Locale } from '../../common/constants/locale.constants';
import { UserRole, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { AuditAction } from '../audit/audit.enums';
import {
  findPasswordViolations,
  PasswordViolation,
} from './password-policy.service';
import {
  assertNotLastSuperadmin,
  assertRegionsAssigned,
  auditActionForUpdate,
  normalizeRegionIds,
  removesActiveSuperadmin,
  type UserState,
} from './user-rules';

const SUPER: UserState = {
  full_name: 'Рустам Саидов',
  email: 'r.saidov@korzinka.uz',
  role: UserRole.Super,
  status: UserStatus.Active,
  language: Locale.Ru,
  all_regions: false,
  region_ids: [],
};

function codeOf(action: () => void): string | undefined {
  try {
    action();
    return undefined;
  } catch (error: unknown) {
    return error instanceof DomainException ? error.code : 'unexpected';
  }
}

describe('user rules', () => {
  const removalCases: [string, UserState, boolean][] = [
    ['demotion', { ...SUPER, role: UserRole.Manager }, true],
    ['disabling', { ...SUPER, status: UserStatus.Disabled }, true],
    ['renaming', { ...SUPER, full_name: 'Р. Саидов' }, false],
  ];

  it.each(removalCases)(
    'detects removal of an active superadmin: %s',
    (_name, after, expected) => {
      expect(removesActiveSuperadmin(SUPER, after)).toBe(expected);
    },
  );

  it('protects the last active superadmin only', () => {
    const demoted: UserState = { ...SUPER, role: UserRole.Manager };

    expect(
      codeOf(() => {
        assertNotLastSuperadmin(SUPER, demoted, 0);
      }),
    ).toBe(ErrorCode.LAST_SUPERADMIN);
    expect(
      codeOf(() => {
        assertNotLastSuperadmin(SUPER, demoted, 1);
      }),
    ).toBeUndefined();
    const disabledSuper: UserState = {
      ...SUPER,
      status: UserStatus.Disabled,
    };
    expect(
      codeOf(() => {
        assertNotLastSuperadmin(disabledSuper, demoted, 0);
      }),
    ).toBeUndefined();
  });

  it('requires regions for managers and approvers, not for superadmins', () => {
    expect(
      codeOf(() => {
        assertRegionsAssigned(UserRole.Manager, []);
      }),
    ).toBe(ErrorCode.VALIDATION_FAILED);
    expect(
      codeOf(() => {
        assertRegionsAssigned(UserRole.Super, []);
      }),
    ).toBeUndefined();
    expect(normalizeRegionIds(UserRole.Super, ['r1'])).toEqual([]);
    expect(normalizeRegionIds(UserRole.Approver, ['r1'])).toEqual(['r1']);
  });

  it('chooses the audit action by the most significant change', () => {
    const disable = {
      status: { old: UserStatus.Active, new: UserStatus.Disabled },
    };
    const enable = {
      status: { old: UserStatus.Disabled, new: UserStatus.Active },
    };

    expect(
      auditActionForUpdate({ ...disable, role: { old: 'a', new: 'b' } }),
    ).toBe(AuditAction.Disable);
    expect(auditActionForUpdate(enable)).toBe(AuditAction.Enable);
    expect(auditActionForUpdate({ region_ids: { old: [], new: ['r'] } })).toBe(
      AuditAction.RoleChange,
    );
    expect(auditActionForUpdate({ full_name: { old: 'a', new: 'b' } })).toBe(
      AuditAction.Update,
    );
  });

  it('validates passwords against the policy', () => {
    const policy = { minLength: 12, maxLength: 128 };

    expect(findPasswordViolations('short', 'u', policy)).toEqual([
      PasswordViolation.TooShort,
    ]);
    expect(
      findPasswordViolations('m.tursunova1', 'M.Tursunova1', policy),
    ).toEqual([PasswordViolation.SameAsLogin]);
    expect(findPasswordViolations('x'.repeat(129), 'u', policy)).toEqual([
      PasswordViolation.TooLong,
    ]);
    expect(findPasswordViolations('long-enough-password', 'u', policy)).toEqual(
      [],
    );
  });
});
