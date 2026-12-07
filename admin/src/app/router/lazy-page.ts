import type { ComponentType } from "react";
import type { RouteObject } from "react-router";

/** Маршрут с лениво загружаемой страницей: чанк грузится при первом переходе. */
export function lazyPage(path: string, load: () => Promise<ComponentType>): RouteObject {
  return {
    path,
    lazy: async () => ({ Component: await load() }),
  };
}
