import {
  BadRequestException,
  HttpStatus,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ExpressAdapter } from '@nestjs/platform-express';
import { Locale } from '../constants/locale.constants';
import type { ErrorResponse } from '../dto/error-response.dto';
import { DomainException } from '../errors/domain.exception';
import { ERROR_MESSAGES } from '../errors/error-catalog';
import { ErrorCode } from '../errors/error-code.enum';
import { AllExceptionsFilter } from './all-exceptions.filter';

interface Reply {
  body: ErrorResponse;
  status: number;
}

function setup() {
  const replies: Reply[] = [];
  const request = { marker: 'request' };
  const response = { marker: 'response' };
  const adapter = new ExpressAdapter();
  jest
    .spyOn(adapter, 'reply')
    .mockImplementation(
      (target: unknown, body: ErrorResponse, status?: number) => {
        expect(target).toBe(response);
        replies.push({ body, status: status ?? HttpStatus.OK });
      },
    );
  const httpAdapterHost = new HttpAdapterHost();
  httpAdapterHost.httpAdapter = adapter;
  const host = new ExecutionContextHost([request, response]);
  const filter = new AllExceptionsFilter(httpAdapterHost);
  const catchException = (exception: unknown): Reply => {
    filter.catch(exception, host);
    const reply = replies.at(-1);
    if (!reply) {
      throw new Error('Filter did not reply');
    }
    return reply;
  };
  return { catchException };
}

describe('AllExceptionsFilter', () => {
  let errorLog: jest.SpyInstance;

  beforeEach(() => {
    errorLog = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    errorLog.mockRestore();
  });

  it('renders a DomainException with catalog status, texts and details', () => {
    const { catchException } = setup();

    const reply = catchException(
      new DomainException(ErrorCode.TASK_LOCKED, { locked_by_name: 'Азиз' }),
    );

    expect(reply.status).toBe(HttpStatus.CONFLICT);
    expect(reply.body).toEqual({
      code: ErrorCode.TASK_LOCKED,
      message_ru: ERROR_MESSAGES[Locale.Ru].TASK_LOCKED,
      message_uz: ERROR_MESSAGES[Locale.Uz].TASK_LOCKED,
      message_en: ERROR_MESSAGES[Locale.En].TASK_LOCKED,
      details: { locked_by_name: 'Азиз' },
    });
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('maps validation failures to 422 with per-field details', () => {
    const { catchException } = setup();
    const details = {
      fields: [{ path: 'price', code: 'too_small', message: 'Too small' }],
    };

    const reply = catchException(
      new DomainException(ErrorCode.VALIDATION_FAILED, details),
    );

    expect(reply.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(reply.body.code).toBe(ErrorCode.VALIDATION_FAILED);
    expect(reply.body.details).toEqual(details);
  });

  it('maps a Nest NotFoundException to NOT_FOUND with the reason', () => {
    const { catchException } = setup();

    const reply = catchException(new NotFoundException('Cannot GET /api/v1/x'));

    expect(reply.status).toBe(HttpStatus.NOT_FOUND);
    expect(reply.body.code).toBe(ErrorCode.NOT_FOUND);
    expect(reply.body.details).toEqual({ reason: 'Cannot GET /api/v1/x' });
  });

  it('maps an unlisted 4xx status to BAD_REQUEST but keeps the status', () => {
    const { catchException } = setup();

    const reply = catchException(
      new BadRequestException('Validation failed (uuid is expected)'),
    );

    expect(reply.status).toBe(HttpStatus.BAD_REQUEST);
    expect(reply.body.code).toBe(ErrorCode.BAD_REQUEST);
  });

  it('passes a custom HttpException body (terminus) through as details', () => {
    const { catchException } = setup();
    const healthResult = {
      status: 'error',
      error: { database: { status: 'down' } },
    };

    const reply = catchException(new ServiceUnavailableException(healthResult));

    expect(reply.status).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(reply.body.code).toBe(ErrorCode.SERVICE_UNAVAILABLE);
    expect(reply.body.details).toEqual(healthResult);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('respects exposed http-errors from body-parser (malformed JSON)', () => {
    const { catchException } = setup();
    const parseError = Object.assign(new SyntaxError('Unexpected token'), {
      status: HttpStatus.BAD_REQUEST,
      expose: true,
    });

    const reply = catchException(parseError);

    expect(reply.status).toBe(HttpStatus.BAD_REQUEST);
    expect(reply.body.code).toBe(ErrorCode.BAD_REQUEST);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('hides unknown errors behind 500 INTERNAL_ERROR and logs them', () => {
    const { catchException } = setup();
    const secret = new Error('password=hunter2 at db.internal:5432');

    const reply = catchException(secret);

    expect(reply.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(reply.body.code).toBe(ErrorCode.INTERNAL_ERROR);
    expect(reply.body.details).toBeNull();
    expect(JSON.stringify(reply.body)).not.toContain('hunter2');
    expect(JSON.stringify(reply.body)).not.toContain('at ');
    expect(errorLog).toHaveBeenCalledWith(secret, expect.any(String));
  });

  it('treats non-Error throwables as internal errors', () => {
    const { catchException } = setup();

    const reply = catchException('boom');

    expect(reply.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(reply.body.code).toBe(ErrorCode.INTERNAL_ERROR);
  });
});
