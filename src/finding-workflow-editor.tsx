import React, { useEffect, useRef, useState } from "react";
import type { JsonObject } from "@dotcomrow/shell-contract";
import type { ResultActionApi } from "./result-actions-client";

type Recipe = "generic-landscape" | "product-landscape";
type Draft = {
  name: string; query: "finding.title" | "finding.thesis"; limit: number; recipe: Recipe;
  title: "finding.title" | "investigation.title"; message: "investigation.summary" | "search.summary";
};
type Definition = {
  version: 1;
  steps: [
    { action: "search"; query: Draft["query"]; limit: number },
    { action: "investigate"; input: "search.results"; recipe: { key: Recipe; version: "1.0.0" } },
    { action: "notify"; title: Draft["title"]; message: Draft["message"] },
  ];
};
type Workflow = { name: string; revision: number; definition: Definition };
type Finding = { id: string; title: string };
type Run = {
  id: string; status: string; createdAt: string; matchCount: number | null; error: string | null;
  query: string | null; investigationQuery: string | null;
  outcome: { investigationId: string; summary: string; notification: string } | null;
};

const defaults: Draft = {
  name: "Follow up on a saved finding", query: "finding.thesis", limit: 8,
  recipe: "generic-landscape", title: "finding.title", message: "investigation.summary",
};
const labels: Record<string, string> = {
  queued: "Queued", investigating: "Investigating", completed: "Completed", partial: "Completed with partial results",
  no_matches: "No matching evidence", failed: "Failed", cancelled: "Cancelled",
};
const isPending = (run: Run) => run.status === "queued" || run.status === "investigating";

function toDraft(workflow: Workflow | null): Draft {
  if (!workflow) return defaults;
  const [search, investigation, notify] = workflow.definition.steps;
  return { name: workflow.name, query: search.query, limit: search.limit,
    recipe: investigation.recipe.key, title: notify.title, message: notify.message };
}

function toDefinition(draft: Draft): Definition {
  return {
    version: 1,
    steps: [
      { action: "search", query: draft.query, limit: draft.limit },
      { action: "investigate", input: "search.results", recipe: { key: draft.recipe, version: "1.0.0" } },
      { action: "notify", title: draft.title, message: draft.message },
    ],
  };
}

export function FindingWorkflowEditor({ api, workspaceId, projectId, onOpenInvestigations }: {
  api: ResultActionApi; workspaceId: string; projectId: string; onOpenInvestigations?: () => void;
}) {
  const controller = useRef(new AbortController());
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [draft, setDraft] = useState(defaults);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [currentFinding, setCurrentFinding] = useState("");
  const [runs, setRuns] = useState<Run[]>([]);
  const [pending, setPending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(workflow));
  const request = (operation: "finding-load" | "finding-save" | "finding-run", payload: JsonObject = {}) =>
    api(operation, { workspaceId, projectId, ...payload }, controller.current.signal);

  function applyRuns(reply: JsonObject) {
    const next = Array.isArray(reply.findingRuns) ? reply.findingRuns as unknown as Run[] : [];
    setRuns(next);
    setPending(next.some(isPending));
  }

  async function load() {
    const signal = controller.current.signal;
    const reply = await request("finding-load");
    if (signal.aborted) return;
    const saved = (reply.findingWorkflow ?? null) as unknown as Workflow | null;
    const available = Array.isArray(reply.findings) ? reply.findings as unknown as Finding[] : [];
    setWorkflow(saved);
    setDraft(toDraft(saved));
    setFindings(available);
    const initial = available.find(item => item.id === reply.starterFindingId) ?? available[0];
    setCurrentFinding(value => available.some(item => item.id === value) ? value : (initial?.id ?? ""));
    applyRuns(reply);
    setLoaded(true);
  }

  async function perform(action: string, task: () => Promise<void>) {
    const signal = controller.current.signal;
    setBusy(action);
    setError("");
    setStatus("");
    try { await task(); }
    catch (cause) {
      if (!signal.aborted) setError(cause instanceof Error ? cause.message : "The finding workflow request failed.");
    } finally {
      if (!signal.aborted) setBusy("");
    }
  }

  useEffect(() => {
    const session = new AbortController();
    controller.current = session;
    void perform("load", load);
    return () => session.abort();
  }, [api, workspaceId, projectId]);

  useEffect(() => {
    if (!pending) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      if (stopped || controller.current.signal.aborted) return;
      try {
        const reply = await request("finding-load");
        if (!stopped && !controller.current.signal.aborted) applyRuns(reply);
      } catch (cause) {
        if (!stopped && !controller.current.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Run status is temporarily unavailable.");
        }
      } finally {
        if (!stopped && !controller.current.signal.aborted) timer = setTimeout(() => void check(), 6000);
      }
    }
    timer = setTimeout(() => void check(), 2500);
    return () => { stopped = true; clearTimeout(timer); };
  }, [pending, api, workspaceId, projectId]);

  function edit(fields: Partial<Draft>) { setDraft(current => ({ ...current, ...fields })); }

  async function save() {
    const signal = controller.current.signal;
    const reply = await request("finding-save", {
      name: draft.name, revision: workflow?.revision ?? 0, definition: toDefinition(draft),
    });
    if (signal.aborted) return;
    const saved = reply.findingWorkflow as unknown as Workflow;
    if (!saved?.revision) throw new Error("Signal could not confirm the save.");
    setWorkflow(saved);
    setDraft(toDraft(saved));
    setStatus("Finding workflow saved.");
  }

  async function start() {
    const signal = controller.current.signal;
    const reply = await request("finding-run", { findingId: currentFinding, revision: workflow?.revision ?? 0 });
    if (signal.aborted) return;
    if (typeof reply.runId !== "string") throw new Error("Signal could not confirm the run was queued.");
    setPending(true);
    setStatus("Finding workflow queued. Signal will notify you after the investigation finishes.");
  }

  return <section aria-busy={Boolean(busy)}>
    {status && <p role="status">{status}</p>}
    {error && <p role="alert" className="error-banner">{error}</p>}
    {!loaded ? <button type="button" className="button subtle" disabled={Boolean(busy)}
      onClick={() => void perform("load", load)}>{busy ? "Loading…" : "Retry loading"}</button> : <>
      <form className="result-actions-form" onSubmit={event => { event.preventDefault(); void perform("save", save); }}>
        <fieldset disabled={Boolean(busy)}>
          <legend>Saved finding workflow</legend>
          <label><span>Name</span><input required maxLength={100} value={draft.name}
            onChange={event => edit({ name: event.target.value })} /></label>
        </fieldset>
        <fieldset disabled={Boolean(busy)}>
          <legend>Search project evidence</legend>
          <label><span>Search text</span><select value={draft.query}
            onChange={event => edit({ query: event.target.value as Draft["query"] })}>
            <option value="finding.thesis">Finding thesis</option>
            <option value="finding.title">Finding title</option>
          </select></label>
          <label><span>Maximum evidence matches</span><input type="number" min={1} max={12} required
            value={draft.limit || ""} onChange={event => edit({ limit: Number(event.target.value) })} /></label>
        </fieldset>
        <fieldset disabled={Boolean(busy)}>
          <legend>Run an investigation</legend>
          <p>Uses the matched evidence to refine the investigation query and seed the selected recipe. A run with no matches ends here. The recipe may send the refined search terms to public sources.</p>
          <label><span>Investigation recipe</span><select value={draft.recipe}
            onChange={event => edit({ recipe: event.target.value as Recipe })}>
            <option value="generic-landscape">Generic landscape</option>
            <option value="product-landscape">Product and competitor landscape</option>
          </select></label>
        </fieldset>
        <fieldset disabled={Boolean(busy)}>
          <legend>Send a browser notification</legend>
          <p>Runs when the investigation finishes with results and uses your saved device preference.</p>
          <label><span>Title</span><select value={draft.title}
            onChange={event => edit({ title: event.target.value as Draft["title"] })}>
            <option value="finding.title">Finding title</option>
            <option value="investigation.title">Investigation title</option>
          </select></label>
          <label><span>Message</span><select value={draft.message}
            onChange={event => edit({ message: event.target.value as Draft["message"] })}>
            <option value="investigation.summary">Investigation summary</option>
            <option value="search.summary">Evidence search summary</option>
          </select></label>
        </fieldset>
        <button className="button primary" type="submit" disabled={Boolean(busy) || (!dirty && Boolean(workflow?.revision))}>
          {busy === "save" ? "Saving…" : "Save finding workflow"}
        </button>
      </form>
      <fieldset className="result-action-test" disabled={Boolean(busy)}>
        <legend>Run from a saved finding</legend>
        <label><span>Finding</span><select value={currentFinding} onChange={event => setCurrentFinding(event.target.value)}>
          {!findings.length && <option value="">No saved findings in this project</option>}
          {findings.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        </select></label>
        <button className="button primary" type="button" disabled={!currentFinding || !workflow?.revision || dirty}
          onClick={() => void perform("run", start)}>{busy === "run" ? "Queuing…" : "Run this finding"}</button>
      </fieldset>
      <section className="result-action-history">
        <div className="panel-head"><h2>Finding workflow runs</h2>
          <button className="button subtle" type="button" disabled={Boolean(busy)}
            onClick={() => void perform("history", async () => applyRuns(await request("finding-load")))}>Refresh runs</button>
        </div>
        {!runs.length ? <p>No finding workflow runs yet.</p> : <ul>
          {runs.map(run => <li className="api-workflow-run" key={run.id}>
            <time dateTime={run.createdAt}>{new Date(run.createdAt).toLocaleString()}</time>
            <strong>{labels[run.status] ?? run.status}</strong>
            {run.matchCount != null && <span>{run.matchCount} evidence match{run.matchCount === 1 ? "" : "es"}</span>}
            {(run.query || run.outcome) && <details><summary>Run details</summary>
              {run.query && <p>Evidence search <strong>{run.query}</strong></p>}
              {run.investigationQuery && (run.matchCount ?? 0) > 0 &&
                <p>Investigation search <strong>{run.investigationQuery}</strong></p>}
              {run.outcome && <p>{run.outcome.summary} Notification queued.</p>}
              {run.outcome && onOpenInvestigations &&
                <button type="button" className="button subtle" onClick={onOpenInvestigations}>Open investigations</button>}
            </details>}
            {run.error && <span>{run.error.replace(/_/g, " ")}</span>}
          </li>)}
        </ul>}
      </section>
    </>}
  </section>;
}
