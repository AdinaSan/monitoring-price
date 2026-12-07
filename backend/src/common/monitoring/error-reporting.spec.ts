import * as Sentry from '@sentry/node';
import { initErrorReporting, reportError } from './error-reporting';

jest.mock('@sentry/node', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
}));

describe('error reporting (CMN-6.04)', () => {
  it('stays off without SENTRY_DSN', () => {
    expect(
      initErrorReporting({
        dsn: undefined,
        environment: 'test',
        release: undefined,
      }),
    ).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('initialises Sentry with the DSN, environment and release', () => {
    expect(
      initErrorReporting({
        dsn: 'https://key@o1.ingest.sentry.io/1',
        environment: 'production',
        release: 'backend@1.2.3',
      }),
    ).toBe(true);
    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        environment: 'production',
        release: 'backend@1.2.3',
      }),
    );
  });

  it('reports errors with job tags', () => {
    const error = new Error('boom');
    reportError(error, { job: 'export' });
    expect(Sentry.captureException).toHaveBeenCalledWith(error, {
      tags: { job: 'export' },
    });
  });
});
