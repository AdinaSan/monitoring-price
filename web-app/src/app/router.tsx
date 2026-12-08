import { createBrowserRouter } from "react-router";
import { SessionLoadingPage } from "@/pages/auth-state";
import { SystemStatePage } from "@/pages/system-state";
import { TasksPage } from "@/pages/tasks";
import { LaunchRedirect } from "./launch/launch-redirect";
import { lazyPage, pageLoaders } from "./lazy-routes";
import { Layout } from "./layout";
import { ROUTES } from "./routes";

export const router = createBrowserRouter([
  {
    element: <Layout />,
    // Пока подгружается экран, на который открыто приложение (ссылка «Продолжить сбор»).
    HydrateFallback: SessionLoadingPage,
    children: [
      { path: ROUTES.root, element: <LaunchRedirect /> },
      { path: ROUTES.tasks, element: <TasksPage /> },
      { path: ROUTES.skuList, lazy: lazyPage(pageLoaders.skuList) },
      { path: ROUTES.skuCard, lazy: lazyPage(pageLoaders.skuCard) },
      { path: ROUTES.scanner, lazy: lazyPage(pageLoaders.scanner) },
      { path: ROUTES.lockLost, lazy: lazyPage(pageLoaders.lockLost) },
      { path: ROUTES.photos, lazy: lazyPage(pageLoaders.photos) },
      { path: ROUTES.photoNew, lazy: lazyPage(pageLoaders.photoCamera) },
      { path: ROUTES.photoTag, lazy: lazyPage(pageLoaders.photoTag) },
      { path: ROUTES.summary, lazy: lazyPage(pageLoaders.summary) },
      { path: ROUTES.state, element: <SystemStatePage /> },
      { path: "*", element: <SystemStatePage kind="not-found" /> },
    ],
  },
]);
