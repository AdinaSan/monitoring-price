import { retentionCutoff } from './retention-cutoff';

describe('retentionCutoff', () => {
  it('goes back whole calendar months keeping the time of day', () => {
    expect(
      retentionCutoff(new Date('2026-12-07T10:15:00Z'), 12).toISOString(),
    ).toBe('2025-12-07T10:15:00.000Z');
  });

  it('clamps to the last day of a shorter month', () => {
    expect(
      retentionCutoff(new Date('2026-03-31T00:00:00Z'), 1).toISOString(),
    ).toBe('2026-02-28T00:00:00.000Z');
  });

  it('crosses the year boundary', () => {
    expect(
      retentionCutoff(new Date('2027-01-15T00:00:00Z'), 2).toISOString(),
    ).toBe('2026-11-15T00:00:00.000Z');
  });
});
