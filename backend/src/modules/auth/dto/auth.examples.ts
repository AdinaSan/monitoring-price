import type {
  AccessDeniedDetails,
  InvalidCredentialsDetails,
  LockedDetails,
} from './auth-errors.dto';
import { AccessDeniedReason } from './auth-errors.dto';

export const INVALID_CREDENTIALS_EXAMPLE: InvalidCredentialsDetails = {
  attempts_left: 3,
};

export const LOCKED_EXAMPLE: LockedDetails = {
  locked_until: '2027-01-12T05:15:00.000Z',
  retry_after_seconds: 840,
};

export const ACCESS_DENIED_EXAMPLE: AccessDeniedDetails = {
  reason: AccessDeniedReason.Disabled,
  contact: {
    name: 'Азиз Каримов',
    email: 'a.karimov@korzinka.uz',
    phone: '+998901234567',
  },
};
