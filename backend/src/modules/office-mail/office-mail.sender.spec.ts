import { retryDelayMs } from './office-mail.sender';

describe('retryDelayMs', () => {
  it('doubles the delay with every attempt: 1, 2, 4, 8 minutes', () => {
    const minute = 60_000;
    expect(
      [1, 2, 3, 4].map((attempt) => retryDelayMs(minute, attempt)),
    ).toEqual([minute, 2 * minute, 4 * minute, 8 * minute]);
  });
});
