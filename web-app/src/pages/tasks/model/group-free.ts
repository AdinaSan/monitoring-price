import type { AppTask } from "@/shared/api/contracts/collection";

export interface FreeStoreGroup {
  storeId: string;
  tasks: AppTask[];
}

/** Свободные задания по маркетам: у одного маркета несколько корзин (макет Tasks, «Можно выбрать самому»). */
export function groupFreeByStore(tasks: readonly AppTask[]): FreeStoreGroup[] {
  const groups = new Map<string, FreeStoreGroup>();
  for (const task of tasks) {
    const group = groups.get(task.store.id) ?? { storeId: task.store.id, tasks: [] };
    group.tasks.push(task);
    groups.set(task.store.id, group);
  }
  return Array.from(groups.values());
}

/** Корзину держит другой оператор: выбрать нельзя, показываем «Занят: имя». */
export function isBusyForMe(task: AppTask): boolean {
  return task.lock !== null && !task.lock.is_mine;
}
