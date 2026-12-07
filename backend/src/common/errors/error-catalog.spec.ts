import { HttpStatus } from '@nestjs/common';
import { Locale } from '../constants/locale.constants';
import {
  ERROR_HTTP_STATUS,
  ERROR_MESSAGES,
  errorCodeForStatus,
} from './error-catalog';
import { ErrorCode } from './error-code.enum';

const ALL_CODES = Object.values(ErrorCode);

describe('error catalog', () => {
  it.each(Object.values(Locale))(
    'has a non-empty %s message for every code',
    (locale) => {
      for (const code of ALL_CODES) {
        expect(ERROR_MESSAGES[locale][code].trim()).not.toBe('');
      }
    },
  );

  it('maps every code to an error HTTP status', () => {
    for (const code of ALL_CODES) {
      expect(ERROR_HTTP_STATUS[code]).toBeGreaterThanOrEqual(
        HttpStatus.BAD_REQUEST,
      );
    }
  });

  it.each([
    [HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED],
    [HttpStatus.UNPROCESSABLE_ENTITY, ErrorCode.VALIDATION_FAILED],
    [HttpStatus.METHOD_NOT_ALLOWED, ErrorCode.BAD_REQUEST],
    [HttpStatus.BAD_GATEWAY, ErrorCode.INTERNAL_ERROR],
  ])('derives a generic code for HTTP %i', (status, code) => {
    expect(errorCodeForStatus(status)).toBe(code);
  });
});
