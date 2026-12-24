export interface FreeTask {
  id: string;
  regionId: string;
}

export interface RegionOperator {
  operatorId: string;
  regionId: string;
}

export interface TaskShare {
  taskId: string;
  operatorId: string;
}

/**
 * Делит свободные маркеты волны между операторами корзины: маркет получает оператор его региона,
 * у которого сейчас меньше всего маркетов в волне (`load` — уже назначенные, в том числе
 * закреплённые). При равенстве — первый по порядку `operators`, поэтому от волны к волне состав
 * не прыгает. В регионе нет операторов корзины — маркет остаётся свободным.
 */
export function distribute(
  tasks: readonly FreeTask[],
  operators: readonly RegionOperator[],
  load: ReadonlyMap<string, number>,
): TaskShare[] {
  const current = new Map(load);
  return tasks.flatMap((task) => {
    const [first, ...others] = operators.filter(
      (operator) => operator.regionId === task.regionId,
    );
    if (first === undefined) {
      return [];
    }
    const loadOf = (operatorId: string) => current.get(operatorId) ?? 0;
    const least = others.reduce(
      (best, next) =>
        loadOf(next.operatorId) < loadOf(best.operatorId) ? next : best,
      first,
    );
    current.set(least.operatorId, loadOf(least.operatorId) + 1);
    return [{ taskId: task.id, operatorId: least.operatorId }];
  });
}
