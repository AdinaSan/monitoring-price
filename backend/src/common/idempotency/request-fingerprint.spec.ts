import { readIdempotencyKey } from './idempotency-key.decorator';
import { canonicalJson, requestFingerprint } from './request-fingerprint';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-code.enum';

const KEY = '5B0F8E1C-4A7D-4F62-9C1E-2D3B4A5C6D7E';

describe('request fingerprint', () => {
  it('ignores key order and undefined fields', () => {
    expect(canonicalJson({ b: 1, a: [{ d: null, c: undefined }] })).toBe(
      '{"a":[{"d":null}],"b":1}',
    );
    expect(requestFingerprint('patch', '/app/rows/1', { a: 1, b: 2 })).toBe(
      requestFingerprint('PATCH', '/app/rows/1', { b: 2, a: 1 }),
    );
  });

  it('differs by body, path and method', () => {
    const base = requestFingerprint('PATCH', '/app/rows/1', { a: 1 });
    expect(requestFingerprint('PATCH', '/app/rows/1', { a: 2 })).not.toBe(base);
    expect(requestFingerprint('PATCH', '/app/rows/2', { a: 1 })).not.toBe(base);
    expect(requestFingerprint('POST', '/app/rows/1', { a: 1 })).not.toBe(base);
  });
});

describe('Idempotency-Key header', () => {
  const codeOf = (value: string | undefined) => {
    try {
      readIdempotencyKey(value);
      return undefined;
    } catch (error: unknown) {
      return error instanceof DomainException
        ? [error.code, error.details]
        : error;
    }
  };

  it('accepts a UUID and normalizes it to lower case', () => {
    expect(readIdempotencyKey(` ${KEY} `)).toBe(KEY.toLowerCase());
  });

  it('rejects a missing or malformed key with 400 IDEMPOTENCY_KEY_MISSING', () => {
    expect(codeOf(undefined)).toEqual([
      ErrorCode.IDEMPOTENCY_KEY_MISSING,
      { header: 'Idempotency-Key', reason: 'missing' },
    ]);
    expect(codeOf('retry-1')).toEqual([
      ErrorCode.IDEMPOTENCY_KEY_MISSING,
      { header: 'Idempotency-Key', reason: 'invalid_format' },
    ]);
  });
});
