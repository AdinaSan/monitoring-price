import { WaveStatus } from '../../../common/enums';
import { canViewTask, type TaskViewFacts } from './task-access';

const BASE: TaskViewFacts = {
  operatorId: 'me',
  lockIsMine: false,
  assignedOperatorId: 'other',
  taskRegionId: 'tk',
  waveStatus: WaveStatus.Active,
  freeChoiceEnabled: true,
  operatorRegionIds: ['tk'],
};

describe('who may view task rows', () => {
  it('lets the lock holder and the assigned operator in', () => {
    expect(canViewTask({ ...BASE, lockIsMine: true })).toBe(true);
    expect(canViewTask({ ...BASE, assignedOperatorId: 'me' })).toBe(true);
  });

  it('lets a free task in only with free choice, in my region, in an active wave', () => {
    const free = { ...BASE, assignedOperatorId: null };
    expect(canViewTask(free)).toBe(true);
    expect(canViewTask({ ...free, freeChoiceEnabled: false })).toBe(false);
    expect(canViewTask({ ...free, operatorRegionIds: ['sa'] })).toBe(false);
    expect(canViewTask({ ...free, waveStatus: WaveStatus.Closed })).toBe(false);
  });

  it('refuses a task assigned to someone else', () => {
    expect(canViewTask(BASE)).toBe(false);
  });
});
