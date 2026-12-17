import React, { useRef, useState } from "react";
import type { JsonObject } from "@dotcomrow/shell-contract";
import type { ResultActionApi } from "./result-actions-client";

type Channel = "preview" | "production";
type Definition = {
  version: 1;
  trigger: "api";
  inputField: string;
  steps: [
    { action: "webhook"; endpoint: string; requestField: string },
    { action: "map"; responsePath: string[]; outputField: string },
  ];
};
export type ApiWorkflow = { id: string; name: string; revision: number; enabled: boolean; hasCredential: boolean; definition: Definition };
export type ApiWorkflowRun = { id: string; status: string; error: string | null; output: JsonObject | null; createdAt: string };
type Draft = { name: string; enabled: boolean; inputField: string; endpoint: string; requestField: string; responsePath: string; outputField: string };

const defaultDraft: Draft = {
  name: "Web service lookup", enabled: false, inputField: "query", endpoint: "", requestField: "query",
  responsePath: "data.summary", outputField: "summary",
};
const fieldPattern = "[A-Za-z][A-Za-z0-9_\\-]{0,63}";
const exampleGateway = "https://api.suncoast.systems/research/v1/workflows";
const statuses: Record<string, string> = {
  queued: "Queued", running: "Running", succeeded: "Succeeded", failed: "Failed", cancelled: "Cancelled",
  indeterminate: "Outcome unknown",
};
const errors: Record<string, string> = {
  destination_not_public: "The endpoint did not resolve to a public address.",
  destination_unavailable: "The endpoint could not be resolved.",
  remote_http_error: "The endpoint returned an unsuccessful HTTP status.",
  response_field_missing: "The response did not contain the mapped field.",
  response_is_not_json: "The endpoint did not return JSON.",
  worker_interrupted: "Signal could not confirm whether the request completed.",
  queue_expired: "The run expired in the queue.",
};

function fromWorkflow(workflow: ApiWorkflow | null): Draft {
  if (!workflow) return { ...defaultDraft };
  const { name, enabled, definition: { inputField, steps: [webhook, map] } } = workflow;
  return { name, enabled, inputField, endpoint: webhook.endpoint, requestField: webhook.requestField,
    responsePath: map.responsePath.join("."), outputField: map.outputField };
}

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function InputField({ label, value, change }: { label: string; value: string; change: (value: string) => void }) {
  return <label><span>{label}</span>
    <input required pattern={fieldPattern} maxLength={64} value={value} onChange={(event) => change(event.target.value)}
      autoCapitalize="none" spellCheck={false} />
  </label>;
}

export function ApiWorkflowEditor({ channel, api, workspaceId, projectId, initial, initialRuns, signal, onLoad }: {
  channel: Channel;
  api: ResultActionApi;
  workspaceId: string;
  projectId: string;
  initial: ApiWorkflow | null;
  initialRuns: ApiWorkflowRun[];
  signal: AbortSignal;
  onLoad: (reply: JsonObject) => void;
}) {
  const [workflow, setWorkflow] = useState(initial);
  const [draft, setDraft] = useState(() => fromWorkflow(initial));
  const [runs, setRuns] = useState(initialRuns);
  const [keyMode, setKeyMode] = useState<"keep" | "rotate" | "revoke">("keep");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const saving = useRef(false);

  function change(edit: Partial<Draft>) { setDraft((current) => ({ ...current, ...edit })); }
  const dirty = JSON.stringify(draft) !== JSON.stringify(fromWorkflow(workflow)) || keyMode !== "keep";
  const runUrl = workflow ? `${exampleGateway}/${channel}/${workflow.id}/runs` : "";
  const example = JSON.stringify({ input: { [workflow?.definition.inputField ?? draft.inputField]: "example" } });
  const curl = runUrl ? [
    `curl --request POST '${runUrl}' \\`,
    '  --header "Authorization: Bearer $SIGNAL_WORKFLOW_KEY" \\',
    "  --header 'Idempotency-Key: example-001' \\",
    "  --header 'Content-Type: application/json' \\",
    `  --data '${example}'`,
  ].join("\n") : "";
  const issue = (caught: unknown) => caught instanceof Error ? caught.message : "Signal could not complete this request.";

  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setToken("");
    setError("");
    setStatus("");
    try {
      const definition: Definition = {
        version: 1, trigger: "api", inputField: draft.inputField,
        steps: [
          { action: "webhook", endpoint: draft.endpoint, requestField: draft.requestField },
          { action: "map", responsePath: draft.responsePath.trim().split("."), outputField: draft.outputField },
        ],
      };
      const nextToken = keyMode === "rotate" ? "swf_" + hex(crypto.getRandomValues(new Uint8Array(32))) : "";
      const credential: JsonObject = nextToken
        ? { credentialHash: hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nextToken)))) }
        : keyMode === "revoke" ? { credentialHash: null } : {};
      const reply = await api("api-save", {
        workspaceId, projectId, name: draft.name, definition, enabled: draft.enabled, revision: workflow?.revision ?? 0,
        ...credential,
      }, signal);
      if (signal.aborted) return;
      const saved = reply.apiWorkflow as unknown as ApiWorkflow;
      if (!saved?.id) throw new Error("Signal could not confirm that the workflow saved.");
      setWorkflow(saved);
      setDraft(fromWorkflow(saved));
      setKeyMode("keep");
      setToken(nextToken);
      setStatus("API workflow saved.");
      onLoad({ apiWorkflow: reply.apiWorkflow });
    } catch (caught) {
      if (!signal.aborted) setError(issue(caught));
    } finally {
      saving.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }

  async function refresh() {
    setBusy(true);
    setError("");
    try {
      const reply = await api("load", { workspaceId, projectId }, signal);
      if (!signal.aborted) {
        setRuns(Array.isArray(reply.apiRuns) ? reply.apiRuns as unknown as ApiWorkflowRun[] : []);
        onLoad(reply);
        if (!dirty) {
          const current = (reply.apiWorkflow ?? null) as unknown as ApiWorkflow | null;
          setWorkflow(current);
          setDraft(fromWorkflow(current));
        }
      }
    } catch (caught) {
      if (!signal.aborted) setError(issue(caught));
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  return <div aria-busy={busy}>
    {status && <p role="status">{status}</p>}
    {error && <p role="alert" className="error-banner">{error}</p>}
    <form className="result-actions-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <fieldset disabled={busy}>
        <legend>Triggered by API</legend>
        <label><span>Name</span><input required maxLength={100} value={draft.name} onChange={(event) => change({ name: event.target.value })} /></label>
        <InputField label="Input field" value={draft.inputField} change={(inputField) => change({ inputField })} />
        <label className="result-action-toggle">
          <input type="checkbox" checked={draft.enabled} onChange={(event) => change({ enabled: event.target.checked })} />
          <span>Accept API runs</span>
        </label>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Call a web service</legend>
        <label><span>Public HTTPS endpoint</span>
          <input required type="url" inputMode="url" maxLength={500} placeholder="https://services.example.com/lookup"
            value={draft.endpoint} onChange={(event) => change({ endpoint: event.target.value })} autoCapitalize="none" />
        </label>
        <InputField label="JSON request field" value={draft.requestField} change={(requestField) => change({ requestField })} />
        <p>Signal sends the value from <code>{draft.inputField || "the API input"}</code> in a JSON POST.</p>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Map the response</legend>
        <label><span>JSON response field path</span>
          <input required maxLength={519} value={draft.responsePath} placeholder="data.summary"
            onChange={(event) => change({ responsePath: event.target.value })} autoCapitalize="none" spellCheck={false} />
        </label>
        <InputField label="Run output field" value={draft.outputField} change={(outputField) => change({ outputField })} />
        <p>The run returns the selected response value as <code>{draft.outputField || "the output field"}</code>.</p>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Integration key</legend>
        <label><span>Key action on save</span>
          <select value={keyMode} onChange={(event) => setKeyMode(event.target.value as typeof keyMode)}>
            <option value="keep">{workflow?.hasCredential ? "Keep current key" : "Save without a key"}</option>
            <option value="rotate">{workflow?.hasCredential ? "Replace key" : "Generate key"}</option>
            {workflow?.hasCredential && <option value="revoke">Revoke key</option>}
          </select>
        </label>
        <p>Signal displays new keys once. Replacing a key immediately disables the previous one.</p>
      </fieldset>
      <button className="button primary" type="submit" disabled={busy || !dirty}>{busy ? "Working…" : "Save API workflow"}</button>
    </form>

    {(token || runUrl) && <fieldset className="result-action-test">
      <legend>Call from your system</legend>
      {token && <label><span>Copy your integration key</span><input value={token} readOnly onFocus={(event) => event.currentTarget.select()} autoComplete="off" /></label>}
      {runUrl && <>
        <label><span>Run endpoint</span><input value={runUrl} readOnly onFocus={(event) => event.currentTarget.select()} /></label>
        <details className="api-workflow-example"><summary>Example request</summary><pre>{curl}</pre>
          <p>Use a new idempotency key for each new run. Read the result with GET at the run endpoint followed by its run ID.</p>
        </details>
      </>}
    </fieldset>}

    <section className="result-action-history">
      <div className="panel-head"><h2>API runs</h2>
        <button type="button" className="button subtle" disabled={busy} onClick={() => void refresh()}>Refresh runs</button>
      </div>
      {runs.length === 0 ? <p>No API runs yet.</p> : <ul>{runs.map((run) => <li key={run.id} className="api-workflow-run">
        <time dateTime={run.createdAt}>{new Date(run.createdAt).toLocaleString()}</time>
        <strong>{statuses[run.status] ?? run.status}</strong>
        {run.error && <span>{errors[run.error] ?? run.error.replace(/_/g, " ")}</span>}
        {run.output && <details><summary>Mapped output</summary><pre>{JSON.stringify(run.output, null, 2)}</pre></details>}
      </li>)}</ul>}
    </section>
  </div>;
}
