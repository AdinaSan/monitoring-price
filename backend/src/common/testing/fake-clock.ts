import { Clock } from '../time/clock';

/** Управляемые часы для тестов: `clock.advance(ms)` вместо ожидания. */
export class FakeClock extends Clock {
  constructor(private current: Date = new Date('2026-12-06T10:00:00Z')) {
    super();
  }

  override now(): Date {
    return new Date(this.current.getTime());
  }

  /** Перевести часы на конкретный момент (тесты с датами волн). */
  set(at: Date): void {
    this.current = new Date(at.getTime());
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
