import type { ResearchView } from "./signal-app";

export const RESEARCH_VIEW_QUERY = "view";

const researchViews = new Set<ResearchView>([
  "overview",
  "opportunities",
  "signals",
  "projects",
  "sources",
  "programs",
  "investigations",
  "reports",
  "preferences",
  "storage",
  "settings",
  "result-actions",
  "feedback",
  "status",
]);

export type ResearchNavigationStore = {
  readView(): ResearchView | null;
  writeView(view: ResearchView, options?: { replace?: boolean }): Promise<void>;
  subscribe(listener: (view: ResearchView | null) => void): () => void;
};

export function isResearchView(value: string | null | undefined): value is ResearchView {
  return Boolean(value && researchViews.has(value as ResearchView));
}

export function researchViewFromQuery(query: Record<string, string | string[]> | undefined): ResearchView | null {
  const value = query?.[RESEARCH_VIEW_QUERY];
  const candidate = Array.isArray(value) ? value[value.length - 1] : value;
  return isResearchView(candidate) ? candidate : null;
}
