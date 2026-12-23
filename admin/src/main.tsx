import { reloadOnStaleChunk } from "@pm/ui";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import { initMonitoring } from "@/shared/lib/monitoring";
import "@/app/styles/index.css";

reloadOnStaleChunk();
void initMonitoring();

const container = document.getElementById("root");
if (!container) throw new Error("#root not found");

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
