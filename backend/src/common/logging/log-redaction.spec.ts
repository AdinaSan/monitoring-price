import { Writable } from 'node:stream';
import pino from 'pino';
import {
  LOG_REDACT_PATHS,
  LOG_REDACTED_VALUE,
  redactRequestUrl,
  redactUrlSecrets,
} from './log-redaction';

function createCapturingLogger() {
  const lines: string[] = [];
  const destination = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      lines.push(chunk.toString());
      callback();
    },
  });
  const logger = pino(
    { redact: { paths: [...LOG_REDACT_PATHS], censor: LOG_REDACTED_VALUE } },
    destination,
  );
  return { logger, output: () => lines.join('') };
}

describe('LOG_REDACT_PATHS', () => {
  it('redacts secret headers of requests and responses', () => {
    const { logger, output } = createCapturingLogger();

    logger.info({
      req: {
        headers: {
          authorization: 'Bearer top-secret-token',
          cookie: 'pm_admin_session=session-secret',
          'x-internal-token': 'service-secret',
          'user-agent': 'jest',
        },
      },
      res: { headers: { 'set-cookie': 'pm_admin_session=new-secret' } },
    });

    const logged = output();
    expect(logged).not.toMatch(
      /top-secret-token|session-secret|service-secret/,
    );
    expect(logged).not.toContain('new-secret');
    expect(logged).toContain('jest');
    expect(logged).toContain(LOG_REDACTED_VALUE);
  });

  it('redacts personal data and credentials at nested levels', () => {
    const { logger, output } = createCapturingLogger();

    logger.info({
      password: 'p1',
      body: { phone: '+998901234567', initData: 'query_id=AAH' },
      user: { profile: { contacts: { phone: '+998935550000' } } },
    });

    const logged = output();
    expect(logged).not.toMatch(/p1"|\+998901234567|query_id|\+998935550000/);
  });

  it('hides the invitation token in request URLs', () => {
    expect(
      redactUrlSecrets('/api/v1/internal/bot/invitations/k3J9x-Q2?x=1'),
    ).toBe(`/api/v1/internal/bot/invitations/${LOG_REDACTED_VALUE}?x=1`);
    expect(redactUrlSecrets('/api/v1/internal/bot/users/42')).toBe(
      '/api/v1/internal/bot/users/42',
    );
    expect(
      redactRequestUrl({
        method: 'GET',
        url: '/api/v1/internal/bot/invitations/abc',
      }),
    ).toEqual({
      method: 'GET',
      url: `/api/v1/internal/bot/invitations/${LOG_REDACTED_VALUE}`,
    });
    expect(redactRequestUrl('raw')).toBe('raw');
  });
});
