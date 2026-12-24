import { Locale } from '../../../common/constants/locale.constants';
import {
  AccessEventType,
  InvitationStatus,
  UserStatus,
} from '../../../common/enums';
import type { AccessEvent } from '../../access-journal/dto/access-event.dto';
import { REGION_EXAMPLE } from '../../regions/dto/region.dto';
import { OperatorAccess } from '../operator-access.enum';
import type { OperatorListItem } from './operator-activity.dto';
import type { Operator, OperatorWithInvitation } from './operator.dto';

const PAGE_META = { page: 1, page_size: 20, total: 1, total_pages: 1 };

export const OPERATOR_EXAMPLE: Operator = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
  full_name: 'Дилноза Юсупова',
  phone: '+998901234567',
  regions: [{ ...REGION_EXAMPLE }],
  all_regions: false,
  language: Locale.Uz,
  status: UserStatus.Invited,
  access: OperatorAccess.AwaitingActivation,
  telegram_id: null,
  invitation: {
    id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a71',
    status: InvitationStatus.Active,
    created_at: '2026-11-01T13:30:00.000Z',
    expires_at: '2026-11-04T13:30:00.000Z',
    used_at: null,
  },
  last_login_at: null,
  created_at: '2026-11-01T13:30:00.000Z',
  updated_at: '2026-11-01T13:30:00.000Z',
};

export const OPERATOR_PAGE_EXAMPLE: {
  items: OperatorListItem[];
  meta: typeof PAGE_META;
} = {
  items: [
    {
      ...OPERATOR_EXAMPLE,
      activity: {
        current_market: null,
        wave: { iso_year: 2026, number: 51 },
        markets: 0,
        rows_checked: 0,
        warning_share_percent: null,
      },
    },
  ],
  meta: PAGE_META,
};

export const OPERATOR_WITH_INVITATION_EXAMPLE: OperatorWithInvitation = {
  operator: OPERATOR_EXAMPLE,
  invitation: {
    id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a71',
    link: 'https://t.me/korzinka_prices_bot?start=k3J9xQ2mV8pLr4Tz7Nw1Bc6Hd0Fy5Gs2Ue9Ai3Ok8Ej',
    expires_at: '2026-11-04T13:30:00.000Z',
    ttl_hours: 72,
  },
};

const ACCESS_EVENT_EXAMPLE: AccessEvent = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a70',
  created_at: '2026-11-02T03:57:00.000Z',
  event: AccessEventType.PhoneMismatch,
  actor: null,
  telegram_id: 123456789,
  phone: '+998935551234',
  invitation_id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a71',
  details: { invitation_revoked: true },
};

export const ACCESS_EVENT_PAGE_EXAMPLE = {
  items: [ACCESS_EVENT_EXAMPLE],
  meta: PAGE_META,
};

export const STATE_CONFLICT_EXAMPLE = {
  status: UserStatus.Active,
  allowed: [UserStatus.Invited],
};

export const PHONE_TAKEN_EXAMPLE = {
  field: 'phone',
  reason: 'archived_operator',
  operator: { id: OPERATOR_EXAMPLE.id, full_name: OPERATOR_EXAMPLE.full_name },
};
