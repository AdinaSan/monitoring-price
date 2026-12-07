import { HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import { ValidationErrorDetailsSchema } from '../dto/error-response.dto';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-code.enum';
import { createValidationPipe } from './validation.pipe';

const RowSchema = z.object({
  shelf_price: z.number().positive(),
  availability: z.enum(['in', 'oos', 'analog']),
  items: z.array(z.object({ qty: z.int().min(1) })).optional(),
});

const QuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

async function captureException(value: unknown): Promise<DomainException> {
  try {
    await createValidationPipe().transform(value, {
      type: 'body',
      schema: RowSchema,
    });
  } catch (error: unknown) {
    if (error instanceof DomainException) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected DomainException');
}

describe('createValidationPipe', () => {
  it('returns the parsed value when input is valid', async () => {
    const result: unknown = await createValidationPipe().transform(
      { page: '3' },
      { type: 'query', schema: QuerySchema },
    );

    expect(result).toEqual({ page: 3 });
  });

  it('applies schema defaults', async () => {
    const result: unknown = await createValidationPipe().transform(
      {},
      { type: 'query', schema: QuerySchema },
    );

    expect(result).toEqual({ page: 1 });
  });

  it('skips parameters without a schema', async () => {
    const value = { anything: true };

    await expect(
      createValidationPipe().transform(value, { type: 'body' }),
    ).resolves.toBe(value);
  });

  it('throws 422 VALIDATION_FAILED with details per field', async () => {
    const exception = await captureException({
      shelf_price: -5,
      availability: 'unknown',
      items: [{ qty: 0 }],
    });

    expect(exception.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(exception.code).toBe(ErrorCode.VALIDATION_FAILED);
    const { fields } = ValidationErrorDetailsSchema.parse(exception.details);
    expect(fields.map(({ path, code }) => ({ path, code }))).toEqual([
      { path: 'shelf_price', code: 'too_small' },
      { path: 'availability', code: 'invalid_value' },
      { path: 'items.0.qty', code: 'too_small' },
    ]);
    for (const field of fields) {
      expect(field.message).not.toBe('');
    }
  });

  it('reports a root-level issue with an empty path', async () => {
    const exception = await captureException('not an object');

    const { fields } = ValidationErrorDetailsSchema.parse(exception.details);
    expect(fields.map(({ path, code }) => ({ path, code }))).toEqual([
      { path: '', code: 'invalid_type' },
    ]);
  });
});
