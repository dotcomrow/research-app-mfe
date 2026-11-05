import { mountResearchApp } from "../src/research-app";
import type { ResearchView } from "../src/signal-app";

const root = document.getElementById("app");
if (!(root instanceof HTMLElement)) throw new Error("Preview mount element was not found.");
const views = new Set<ResearchView>(["overview", "opportunities", "signals", "projects", "sources", "reports"]);
const requested = new URLSearchParams(window.location.search).get("view") as ResearchView | null;
mountResearchApp(root, { initialView: requested && views.has(requested) ? requested : "overview", defaultTheme: "auto", userName: "Chris Lyons", workspaceName: "Local MFE preview" });
