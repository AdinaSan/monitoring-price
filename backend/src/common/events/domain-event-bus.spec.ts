import { DomainEventBus } from './domain-event-bus';
import { DomainEventType, type DomainEvent } from './domain-events';
import { MarketStatus } from '../enums';

const EVENT: DomainEvent = {
  type: DomainEventType.TaskChanged,
  taskId: 't1',
  waveId: 'w1',
  regionId: 'r1',
  status: MarketStatus.InProgress,
  occurredAt: '2027-01-11T05:00:00.000Z',
};

describe('DomainEventBus', () => {
  it('delivers events to every subscriber and stops after unsubscribe', async () => {
    const bus = new DomainEventBus();
    const received: DomainEvent[] = [];
    const off = bus.subscribe((event) => {
      received.push(event);
    });
    await bus.publish(EVENT);
    off();
    await bus.publish(EVENT);
    expect(received).toEqual([EVENT]);
  });

  it('isolates a failing subscriber from the others', async () => {
    const bus = new DomainEventBus();
    const received: DomainEvent[] = [];
    bus.subscribe(() => Promise.reject(new Error('boom')));
    bus.subscribe((event) => {
      received.push(event);
    });
    await expect(bus.publish(EVENT)).resolves.toBeUndefined();
    expect(received).toHaveLength(1);
  });
});
