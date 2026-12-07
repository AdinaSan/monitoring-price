import { useState } from "react";
import { Navigate } from "react-router";
import { getStartParam } from "@/shared/lib/telegram";
import { ROUTES, paths } from "../routes";
import { taskIdFromStartParam } from "./start-param";

/** Параметр запуска срабатывает один раз: возврат на корень дальше ведёт к «Моим заданиям». */
let consumed = false;

function launchTarget(): string {
  const taskId = consumed ? null : taskIdFromStartParam(getStartParam());
  consumed = true;
  return taskId === null ? ROUTES.tasks : paths.skuList(taskId);
}

/**
 * Корень приложения: кнопка бота «Продолжить сбор» (`startapp=task_<id>`) открывает список SKU
 * этого маркета, обычный запуск — «Мои задания». Если маркет уже не мой, экран списка сам покажет
 * «Блокировка истекла» или предложит взять маркет.
 */
export function LaunchRedirect() {
  const [target] = useState(launchTarget);
  return <Navigate to={target} replace />;
}
