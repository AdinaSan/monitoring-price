import { MS_PER_MINUTE } from '../../../common/time/clock';
import {
  afterFailure,
  attemptsLeft,
  INITIAL_LOCK_STATE,
  isLocked,
  type LockState,
  stateFromFailureHistory,
} from './lockout-policy';

const SETTINGS = { maxAttempts: 5, lockoutMs: 15 * MS_PER_MINUTE };
const NOW = new Date('2026-12-06T10:00:00Z');

function failTimes(
  times: number,
  from: LockState = INITIAL_LOCK_STATE,
): LockState {
  let state = from;
  for (let attempt = 0; attempt < times; attempt += 1) {
    state = afterFailure(state, SETTINGS, NOW);
  }
  return state;
}

describe('lockout policy', () => {
  it('counts failures down to the lock', () => {
    const left = [1, 2, 3, 4].map((times) =>
      attemptsLeft(failTimes(times), SETTINGS),
    );

    expect(left).toEqual([4, 3, 2, 1]);
    expect(isLocked(failTimes(4), NOW)).toBe(false);
  });

  it('locks on the N-th consecutive failure for the configured duration', () => {
    const locked = failTimes(5);

    expect(locked).toEqual({
      failedCount: 0,
      lockedUntil: new Date(NOW.getTime() + SETTINGS.lockoutMs),
    });
    expect(isLocked(locked, NOW)).toBe(true);
    expect(isLocked(locked, new Date(NOW.getTime() + SETTINGS.lockoutMs))).toBe(
      false,
    );
  });

  it('starts a fresh series after the lock expires', () => {
    const afterLock = afterFailure(failTimes(5), SETTINGS, NOW);

    expect(afterLock).toEqual({ failedCount: 1, lockedUntil: null });
  });

  it('derives the same state from history for unknown logins', () => {
    for (let failures = 0; failures <= 11; failures += 1) {
      const fromHistory = stateFromFailureHistory(
        failures,
        failures === 0 ? null : NOW,
        SETTINGS,
      );
      expect(fromHistory).toEqual(failTimes(failures));
    }
  });
});
