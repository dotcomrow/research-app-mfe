import React, { useEffect, useRef, useState } from "react";
import type { JsonObject } from "@dotcomrow/shell-contract";
import { ApiWorkflowEditor, type ApiWorkflow, type ApiWorkflowRun } from "./api-workflow-editor";
import { FindingWorkflowEditor } from "./finding-workflow-editor";
import { DatasetWorkflowEditor } from "./dataset-workflow-editor";
import type { ResultActionApi, ResultActionCommand } from "./result-actions-client";
import {
  definition, hydrate, initialDraft, newReviewCondition, ref, reviewFields, sourceOptions,
  type Binding, type Draft, type MapBlock, type Option, type ReviewCondition,
} from "./result-action-definition";

type Sample = { id: string; title: string };
type Run = { id: string; kind: string; status: string; createdAt: string };

function ReviewFilter({ condition, onChange, onRemove }: {
  condition: ReviewCondition; onChange: (condition: ReviewCondition) => void; onRemove: () => void;
}) {
  const field = reviewFields.find((item) => item.key === condition.path[0])!;
  return <div className="result-review-filter" role="group" aria-label={`Filter by ${field.label}`}>
    <label><span>Review field</span><select value={field.key} onChange={(event) => {
      const next = reviewFields.find((item) => item.key === event.target.value);
      if (next) onChange(newReviewCondition(next));
    }}>
      {reviewFields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    {"choices" in field ? (
      <label><span>Equals</span><select value={condition.value} onChange={(event) => onChange({ ...condition, value: event.target.value })}>
        {field.choices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
      </select></label>
    ) : <>
      <label><span>Match</span><select value={condition.operator}
        onChange={(event) => onChange({ ...condition, operator: event.target.value as ReviewCondition["operator"] })}>
        <option value="contains">Contains</option>
        <option value="equals">Equals</option>
      </select></label>
      <label><span>Text</span><input value={condition.value} maxLength={500} required
        onChange={(event) => onChange({ ...condition, value: event.target.value })}/></label>
    </>}
    <button type="button" className="button subtle" onClick={onRemove}>Remove filter</button>
  </div>;
}

function ReviewChecks({ checks }: { checks: JsonObject["checks"] }) {
  if (!Array.isArray(checks)) return null;
  const items = checks.flatMap((check, index) => {
    if (!check || typeof check !== "object" || Array.isArray(check) || !Array.isArray(check.path)) return [];
    const key = check.path[0];
    const field = reviewFields.find((item) => item.key === key);
    if (!field) return [];
    return [<li key={index}>{field.label} {String(check.operator)} “{String(check.value)}” — {check.matched ? "Matched" : "No match"}</li>];
  });
  return items.length ? <ul className="result-action-preview">{items}</ul> : null;
}

function BindingField({ label, value, options, onChange }: {
  label: string; value: Binding; options: Option[]; onChange: (binding: Binding) => void;
}) {
  const selection = "literal" in value ? "text" : value.reference.from + "." + value.reference.path[0];
  return <div className="result-action-binding">
    <label><span>{label}</span><select value={selection} onChange={(event) => {
      const option = options.find((item) => `${item.from}.${item.key}` === event.target.value);
      onChange(option ? ref(option.from, option.key) : { literal: "" });
    }}>
      <option value="text">Custom text</option>
      {options.map(({ from, key, label }) => <option key={`${from}.${key}`} value={`${from}.${key}`}>{label}</option>)}
    </select></label>
    {"literal" in value && <label><span>{label} text</span><input maxLength={240} value={value.literal} onChange={(event) => onChange({ literal: event.target.value })}/></label>}
  </div>;
}

export function ResultActions({ api, workspaceId, projectId, onOpenInvestigations }: {
  api: ResultActionApi; workspaceId: string; projectId: string; onOpenInvestigations?: () => void;
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [selected, setSelected] = useState<"dataset" | "result" | "api" | "finding">("dataset");
  const [apiDetails, setApiDetails] = useState<JsonObject>({});
  const [samples, setSamples] = useState<Sample[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [resultId, setResultId] = useState("");
  const [preview, setPreview] = useState<JsonObject | null>(null);
  const [busy, setBusy] = useState("load");
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const controller = useRef(new AbortController());

  function request(operation: ResultActionCommand, payload: JsonObject = {}) {
    return api(operation, { workspaceId, projectId, ...payload }, controller.current.signal);
  }

  function applyLoad(reply: JsonObject, replaceDraft: boolean) {
    setApiDetails(reply);
    if (replaceDraft) {
      setDraft(hydrate(reply));
      setDirty(false);
      setPreview(null);
    }
    const results = Array.isArray(reply.results) ? reply.results as unknown as Sample[] : [];
    setSamples(results);
    setResultId((current) => results.some((item) => item.id === current) ? current : (results[0]?.id ?? ""));
    setRuns(Array.isArray(reply.runs) ? reply.runs as unknown as Run[] : []);
    setReady(true);
  }

  async function perform(label: string, task: () => Promise<void>) {
    const session = controller.current;
    setBusy(label);
    setError("");
    setStatus("");
    try { await task(); }
    catch (caught) {
      if (!session.signal.aborted) setError(caught instanceof Error ? caught.message : "Result actions could not complete this request.");
    } finally {
      if (!session.signal.aborted) setBusy("");
    }
  }

  useEffect(() => {
    const session = new AbortController();
    controller.current = session;
    void perform("load", async () => {
      const reply = await api("load", { workspaceId, projectId }, session.signal);
      if (!session.signal.aborted) applyLoad(reply, true);
    });
    return () => session.abort();
  }, [api, workspaceId, projectId]);

  function update(edit: Partial<Draft>) {
    setDirty(true);
    setPreview(null);
    setDraft((current) => ({ ...current, ...edit }));
  }

  function setMaps(maps: MapBlock[]) {
    const ids = new Set(maps.map((block) => block.id));
    const repair = (binding: Binding, earlier: Set<string>) =>
      "reference" in binding && binding.reference.from !== "result" && !earlier.has(binding.reference.from)
        ? { literal: "" } : binding;
    const earlier = new Set<string>();
    const valid = maps.map((block) => {
      const input = repair(block.input, earlier);
      earlier.add(block.id);
      return { ...block, input };
    });
    update({ maps: valid, subject: repair(draft.subject, ids), body: repair(draft.body, ids) });
  }

  function move(index: number, direction: number) {
    const blocks = [...draft.maps];
    const current = blocks[index], neighbor = blocks[index + direction];
    if (!current || !neighbor) return;
    blocks[index] = neighbor;
    blocks[index + direction] = current;
    setMaps(blocks);
  }

  // Reserve two of the worker’s 20 conditions for confidence and summary.
  const maxReviewFilters = 18;
  const incompleteFilter = draft.reviews.some((condition) => !condition.value.trim());
  const optionsThrough = (count: number) => [
    ...sourceOptions, ...draft.maps.slice(0, count).map((block, index) => ({
      from: block.id, key: "value", label: `Map value ${index + 1} output`,
    })),
  ];

  function save() {
    return perform("save", async () => {
      const reply = await request("save", {
        name: draft.name, revision: draft.revision, enabled: draft.enabled, definition: definition(draft),
      });
      setDraft(hydrate(reply));
      setDirty(false);
      setStatus("Workflow saved.");
    });
  }

  const apiChannel = apiDetails.apiReleaseChannel;
  const supportsApi = apiChannel === "preview" || apiChannel === "production";

  return <section className="panel result-actions-panel" aria-busy={Boolean(busy)}>
    <div className="panel-head"><div><h1>Workflows</h1><p>Build a sequence of processing steps, or automate an action when a saved result, finding, or API request arrives.</p></div></div>
    {status && <p role="status">{status}</p>}
    {error && <p role="alert" className="error-banner">{error}</p>}
    {!ready ? <button type="button" className="button subtle" disabled={Boolean(busy)}
      onClick={() => void perform("load", async () => applyLoad(await request("load"), true))}>{busy ? "Loading…" : "Retry loading"}</button> : <>
      {supportsApi && <div className="result-action-buttons" role="group" aria-label="Workflow type">
        <button type="button" className={`button ${selected === "dataset" ? "primary" : "subtle"}`}
          aria-pressed={selected === "dataset"} onClick={() => setSelected("dataset")}>Workflow builder</button>
        <button type="button" className={`button ${selected === "result" ? "primary" : "subtle"}`}
          aria-pressed={selected === "result"} onClick={() => setSelected("result")}>Saved result</button>
        <button type="button" className={`button ${selected === "api" ? "primary" : "subtle"}`}
          aria-pressed={selected === "api"} onClick={() => setSelected("api")}>API request</button>
        <button type="button" className={`button ${selected === "finding" ? "primary" : "subtle"}`}
          aria-pressed={selected === "finding"} onClick={() => setSelected("finding")}>Saved finding</button>
      </div>}
      {supportsApi && <div hidden={selected !== "api"}>
        <ApiWorkflowEditor channel={apiChannel} api={api} workspaceId={workspaceId} projectId={projectId}
          initial={(apiDetails.apiWorkflow ?? null) as unknown as ApiWorkflow | null}
          initialRuns={Array.isArray(apiDetails.apiRuns) ? apiDetails.apiRuns as unknown as ApiWorkflowRun[] : []}
          signal={controller.current.signal} onLoad={(reply) => setApiDetails((current) => ({ ...current, ...reply }))}/>
      </div>}
      {supportsApi && selected === "dataset" && <DatasetWorkflowEditor api={api} workspaceId={workspaceId} projectId={projectId}/>}
      {supportsApi && selected === "finding" && <FindingWorkflowEditor api={api} workspaceId={workspaceId}
        projectId={projectId} onOpenInvestigations={onOpenInvestigations} />}
      <div hidden={selected !== "result" && supportsApi}>
      <form className="result-actions-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <fieldset disabled={Boolean(busy)}>
          <legend>Workflow</legend>
          <label><span>Name</span><input value={draft.name} required maxLength={100} onChange={(event) => update({ name: event.target.value })}/></label>
          <label className="result-action-toggle"><input type="checkbox" checked={draft.enabled} onChange={(event) => update({ enabled: event.target.checked })}/>
            <span>Run on newly saved results</span></label>
        </fieldset>
        <fieldset disabled={Boolean(busy)}>
          <legend>Match a result</legend>
          <label><span>Minimum confidence</span><input type="number" min="0" max="1" step="0.01" value={draft.threshold} onChange={(event) => update({ threshold: event.target.value })}/></label>
          <label><span>Summary contains</span><input value={draft.contains} maxLength={500} onChange={(event) => update({ contains: event.target.value })}/></label>
          {draft.reviews.map((condition, index) => <ReviewFilter key={index} condition={condition}
            onChange={(next) => update({ reviews: draft.reviews.map((item, i) => i === index ? next : item) })}
            onRemove={() => update({ reviews: draft.reviews.filter((_, i) => i !== index) })}/>)}
          <button type="button" className="button subtle" disabled={draft.reviews.length >= maxReviewFilters}
            onClick={() => update({ reviews: [...draft.reviews, newReviewCondition(reviewFields[0])] })}>Add review filter</button>
          <p>Review filters require results processed with Review analysis. All filters must match. Preview before using a review field in a notification, as some details may be blank.</p>
        </fieldset>
        {draft.maps.map((block, index) => <fieldset disabled={Boolean(busy)} key={block.id}>
          <legend>Map value {index + 1}</legend>
          <BindingField label="Output value" value={block.input} options={optionsThrough(index)}
            onChange={(input) => update({ maps: draft.maps.map((item) => item.id === block.id ? { ...item, input } : item) })}/>
          <div className="result-action-buttons">
            <button type="button" className="button subtle" disabled={index === 0} onClick={() => move(index, -1)}>Move up</button>
            <button type="button" className="button subtle" disabled={index === draft.maps.length - 1} onClick={() => move(index, 1)}>Move down</button>
            <button type="button" className="button subtle" onClick={() => setMaps(draft.maps.filter((item) => item.id !== block.id))}>Remove</button>
          </div>
        </fieldset>)}
        <button type="button" className="button subtle" disabled={Boolean(busy) || draft.maps.length >= 9}
          onClick={() => update({ maps: [...draft.maps, { id: "map-" + crypto.randomUUID(), input: ref("result", "summary") }] })}>Add mapping step</button>
        <fieldset disabled={Boolean(busy)}>
          <legend>Send a browser notification</legend>
          <p>Uses your saved notification device preference.</p>
          <BindingField label="Title" value={draft.subject} options={optionsThrough(draft.maps.length)} onChange={(subject) => update({ subject })}/>
          <BindingField label="Message" value={draft.body} options={optionsThrough(draft.maps.length)} onChange={(body) => update({ body })}/>
        </fieldset>
        <button type="submit" className="button primary" disabled={Boolean(busy) || !dirty || incompleteFilter}>{busy === "save" ? "Saving…" : "Save workflow"}</button>
      </form>

      <fieldset className="result-action-test" disabled={Boolean(busy)}>
        <legend>Preview and test</legend>
        <label><span>Saved result</span><select value={resultId} onChange={(event) => { setResultId(event.target.value); setPreview(null); }}>
          {!samples.length && <option value="">No processed results yet</option>}
          {samples.map((result) => <option key={result.id} value={result.id}>{result.title}</option>)}
        </select></label>
        <div className="result-action-buttons">
          <button type="button" className="button subtle" disabled={!resultId || incompleteFilter} onClick={() => void perform("preview", async () => {
            setPreview(await request("preview", { resultId, definition: definition(draft) }));
          })}>Preview result</button>
          <button type="button" className="button primary" disabled={!resultId || !draft.revision || dirty} onClick={() => void perform("test", async () => {
            await request("test", { resultId, revision: draft.revision });
            setStatus("Test notification requested. Check your selected device or All devices.");
            applyLoad(await request("load"), false);
          })}>Send test notification</button>
        </div>
        {preview && <ReviewChecks checks={preview.checks}/>}
        {preview && (preview.message ? <div className="result-action-preview">
          <strong>{String((preview.message as JsonObject).subject || "")}</strong>
          <p>{String((preview.message as JsonObject).body || "")}</p>
          {Array.isArray(preview.steps) && <ol>{preview.steps.map((step, index) => {
            const item = step as JsonObject;
            return <li key={String(item.id)}>{item.action === "map" ? `Map value ${index + 1}` : "Notification"}
              {item.action === "map" && <span>{String((item.output as JsonObject).value ?? "")}</span>}
            </li>;
          })}</ol>}
        </div> : <p role="status">This result does not match the workflow.</p>)}
      </fieldset>
      <section className="result-action-history">
        <div className="panel-head"><h2>Recent runs</h2>
          <button type="button" className="button subtle" disabled={Boolean(busy)}
            onClick={() => void perform("refresh", async () => applyLoad(await request("load"), false))}>Refresh runs</button></div>
        {runs.length === 0 ? <p>No runs yet.</p> : <ul>{runs.map((run) => <li key={run.id}>
          <span>{run.kind === "test" ? "Test notification" : "Result notification"}</span>
          <time dateTime={run.createdAt}>{new Date(run.createdAt).toLocaleString()}</time>
          <strong>{run.status === "queued" ? "Handed to notifications" : run.status === "cancelled" ? "Cancelled" : "Pending"}</strong>
        </li>)}</ul>}
      </section>
      </div>
    </>}
  </section>;
}

