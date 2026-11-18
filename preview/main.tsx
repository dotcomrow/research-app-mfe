import { mountResearchApp } from "../src/research-app";
import { isResearchView, RESEARCH_VIEW_QUERY } from "../src/research-navigation";
import type { ResearchNavigationStore } from "../src/research-navigation";
import { createPreviewResearchApi } from "./live-api";

const root = document.getElementById("app");
if (!(root instanceof HTMLElement)) throw new Error("Preview mount element was not found.");
const params = new URLSearchParams(window.location.search);
const requested = params.get(RESEARCH_VIEW_QUERY);
const navigationStore: ResearchNavigationStore = {
  readView() {
    const value = new URL(window.location.href).searchParams.get(RESEARCH_VIEW_QUERY);
    return isResearchView(value) ? value : null;
  },
  async writeView(view, options) {
    const url = new URL(window.location.href);
    url.searchParams.set(RESEARCH_VIEW_QUERY, view);
    window.history[options?.replace ? "replaceState" : "pushState"]({}, "", url);
  },
  subscribe(listener) {
    const onPopState = () => listener(navigationStore.readView());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  },
};
mountResearchApp(root, {
  initialView: isResearchView(requested) ? requested : "overview",
  defaultTheme: "auto",
  userName: "Chris Lyons",
  workspaceName: "Local MFE preview",
  api: params.get("mode") === "fixtures" ? undefined : createPreviewResearchApi(),
  navigationStore,
});
