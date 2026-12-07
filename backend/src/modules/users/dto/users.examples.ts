import { Locale } from '../../../common/constants/locale.constants';
import { UserRole, UserStatus } from '../../../common/enums';
import { REGION_EXAMPLE } from '../../regions/dto/region.dto';
import type { OfficeUser } from './user.dto';

export const OFFICE_USER_EXAMPLE: OfficeUser = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
  login: 'm.tursunova',
  full_name: 'Малика Турсунова',
  email: 'm.tursunova@korzinka.uz',
  role: UserRole.Manager,
  status: UserStatus.Active,
  language: Locale.Ru,
  all_regions: false,
  regions: [REGION_EXAMPLE],
  last_login_at: '2026-12-06T09:21:00.000Z',
  locked_until: null,
  created_at: '2026-11-02T06:00:00.000Z',
  updated_at: '2026-12-01T11:12:00.000Z',
};

export const OFFICE_USER_PAGE_EXAMPLE = {
  items: [OFFICE_USER_EXAMPLE],
  meta: {
    page: 1,
    page_size: 20,
    total: 1,
    total_pages: 1,
    role_counts: { manager: 1, approver: 0, super: 0 },
  },
};

export const USER_ALREADY_EXISTS_EXAMPLE = { field: 'login' };

export const PASSWORD_POLICY_EXAMPLE = {
  violations: ['too_short'],
  min_length: 12,
  max_length: 128,
};
