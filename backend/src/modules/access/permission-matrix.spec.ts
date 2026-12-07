import { UserRole } from '../../common/enums';
import {
  hasPermission,
  permissionListOf,
  regionScopeKindOf,
} from './permission-matrix';
import { OFFICE_ROLES, Permission, RegionScopeKind } from './permission.enum';

/** Ключи прав из контракта backend/docs/contracts/admin-auth.md (админка разбирает только их). */
const CONTRACT_PERMISSIONS = [
  'dashboard.view',
  'review.view',
  'review.edit',
  'review.approve',
  'photos.view',
  'export.create',
  'indexes.view',
  'operators.view',
  'operators.manage',
  'settings.manage',
  'users.manage',
  'purchase_price.view',
];

describe('permission matrix', () => {
  it('uses exactly the permission keys of the contract', () => {
    expect(Object.values(Permission)).toEqual(CONTRACT_PERMISSIONS);
  });

  it('gives the superadmin every permission and all regions', () => {
    expect(permissionListOf(UserRole.Super)).toEqual(CONTRACT_PERMISSIONS);
    expect(regionScopeKindOf(UserRole.Super)).toBe(RegionScopeKind.All);
  });

  it('limits managers and approvers to their regions', () => {
    expect(regionScopeKindOf(UserRole.Manager)).toBe(RegionScopeKind.Assigned);
    expect(regionScopeKindOf(UserRole.Approver)).toBe(RegionScopeKind.Assigned);
  });

  it.each([
    [UserRole.Manager, Permission.ReviewEdit, true],
    [UserRole.Manager, Permission.OperatorsManage, true],
    [UserRole.Manager, Permission.ReviewApprove, false],
    [UserRole.Manager, Permission.UsersManage, false],
    [UserRole.Manager, Permission.SettingsManage, false],
    [UserRole.Approver, Permission.ReviewApprove, true],
    [UserRole.Approver, Permission.ReviewEdit, false],
    [UserRole.Approver, Permission.OperatorsView, false],
    [UserRole.Approver, Permission.UsersManage, false],
  ] as const)('%s has %s: %s', (role, permission, expected) => {
    expect(hasPermission(role, permission)).toBe(expected);
  });

  it('shows purchase price and turnover to every office role (ТЗ §2)', () => {
    for (const role of OFFICE_ROLES) {
      expect(hasPermission(role, Permission.PurchasePriceView)).toBe(true);
    }
  });

  it('grants every permission to at least one role', () => {
    const granted = new Set(OFFICE_ROLES.flatMap(permissionListOf));
    expect([...granted].sort()).toEqual([...CONTRACT_PERMISSIONS].sort());
  });
});
