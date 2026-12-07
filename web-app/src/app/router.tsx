import { createBrowserRouter } from "react-router";
import { LockLostPage } from "@/pages/lock-lost";
import { PhotoCameraPage } from "@/pages/photo-camera";
import { PhotoTagPage } from "@/pages/photo-tag";
import { PhotosPage } from "@/pages/photos";
import { SkuCardPage } from "@/pages/sku-card";
import { SkuListPage } from "@/pages/sku-list";
import { SummaryPage } from "@/pages/summary";
import { SystemStatePage } from "@/pages/system-state";
import { TasksPage } from "@/pages/tasks";
import { LaunchRedirect } from "./launch/launch-redirect";
import { Layout } from "./layout";
import { ROUTES } from "./routes";

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: ROUTES.root, element: <LaunchRedirect /> },
      { path: ROUTES.tasks, element: <TasksPage /> },
      { path: ROUTES.skuList, element: <SkuListPage /> },
      { path: ROUTES.skuCard, element: <SkuCardPage /> },
      { path: ROUTES.lockLost, element: <LockLostPage /> },
      { path: ROUTES.photos, element: <PhotosPage /> },
      { path: ROUTES.photoNew, element: <PhotoCameraPage /> },
      { path: ROUTES.photoTag, element: <PhotoTagPage /> },
      { path: ROUTES.summary, element: <SummaryPage /> },
      { path: ROUTES.state, element: <SystemStatePage /> },
      { path: "*", element: <SystemStatePage kind="not-found" /> },
    ],
  },
]);
