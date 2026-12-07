type Listener = () => void;

const dirtyOwners = new Set<string>();
const listeners = new Set<Listener>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

/**
 * Реестр форм с несохранёнными изменениями. Каждая форма отмечается под своим id, поэтому
 * закрытие одной формы не сбрасывает флаг у другой. Живёт вне React, чтобы его мог читать `app`-слой.
 */
export const unsavedChangesStore = {
  /** Помечает владельца грязным или чистым. */
  set: (owner: string, dirty: boolean): void => {
    const changed = dirty ? !dirtyOwners.has(owner) : dirtyOwners.has(owner);
    if (!changed) return;
    if (dirty) dirtyOwners.add(owner);
    else dirtyOwners.delete(owner);
    emit();
  },
  /** Есть ли хотя бы одна форма с несохранёнными изменениями. */
  hasAny: (): boolean => {
    return dirtyOwners.size > 0;
  },
  subscribe: (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** Сбрасывает реестр (для тестов). */
  reset: (): void => {
    dirtyOwners.clear();
    emit();
  },
};
