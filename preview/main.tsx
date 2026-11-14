import { mountResearchApp } from "../src/research-app";
import type { ResearchView } from "../src/signal-app";
import { createPreviewResearchApi } from "./live-api";

const root = document.getElementById("app");
if (!(root instanceof HTMLElement)) throw new Error("Preview mount element was not found.");
const views = new Set<ResearchView>(["overview", "opportunities", "signals", "projects", "sources", "reports"]);
const params = new URLSearchParams(window.location.search);
const requested = params.get("view") as ResearchView | null;
mountResearchApp(root, {
  initialView: requested && views.has(requested) ? requested : "overview",
  defaultTheme: "auto",
  userName: "Chris Lyons",
  workspaceName: "Local MFE preview",
  api: params.get("mode") === "fixtures" ? undefined : createPreviewResearchApi(),
});
