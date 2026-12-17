import React, { useState } from "react";
import type { JsonObject } from "@dotcomrow/shell-contract";
import type { ResultActionApi } from "./result-actions-client";

type Workflow = { id: string; name: string; projectName: string };
type Credential = {
  id: string; name: string; workflowIds: string[]; createdAt: string; revokedAt: string | null;
};

export function WorkflowIntegrationCredentials({ api, workspaceId, projectId, workflowId, channel, signal }: {
  api: ResultActionApi;
  workspaceId: string;
  projectId: string;
  workflowId?: string;
  channel: "preview" | "production";
  signal: AbortSignal;
}) {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [selection, setSelection] = useState<string[]>([]);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [secret, setSecret] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const scope = { workspaceId, projectId };

  function discover() {
    return api("api-integration-workflows", scope, signal);
  }

  function manage(operation: "list" | "create" | "revoke", data: JsonObject = {}) {
    return api("integration-credentials", { ...scope, channel, operation, ...data }, signal);
  }

  async function perform(task: () => Promise<void>) {
    setBusy(true);
    setStatus("");
    setError("");
    try { await task(); }
    catch (cause) {
      if (!signal.aborted) setError(cause instanceof Error ? cause.message : "Signal could not manage this credential.");
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  function load() {
    return perform(async () => {
      const [available, current] = await Promise.all([discover(), manage("list")]);
      if (signal.aborted) return;
      const options = available.workflows as unknown as Workflow[];
      setWorkflows(options);
      setSelection(workflowId && options.some(({ id }) => id === workflowId) ? [workflowId] : []);
      setCredentials(current.credentials as unknown as Credential[]);
      setLoaded(true);
    });
  }

  function create() {
    return perform(async () => {
      const refreshed = await discover();
      const result = await manage("create", { name, workflowIds: selection, scopeRequestId: refreshed.scopeRequestId });
      if (signal.aborted) return;
      if (typeof result.secret !== "string" || !result.credential) throw new Error("Signal could not confirm creation.");
      setCredentials((current) => [result.credential as unknown as Credential, ...current]);
      setSecret(result.secret);
      setName("");
    });
  }

  function revoke(id: string) {
    return perform(async () => {
      const result = await manage("revoke", { credentialId: id });
      if (signal.aborted) return;
      if (result.revoked !== true) throw new Error("Signal could not confirm revocation.");
      setCredentials((current) => current.map((item) => item.id === id ? { ...item, revokedAt: new Date().toISOString() } : item));
      setConfirm("");
      setStatus("Credential revoked.");
    });
  }

  return <details className="api-workflow-example workflow-integration-credentials"
    onToggle={(event) => { if (event.currentTarget.open && !loaded && !busy) void load(); }}>
    <summary>Integration credentials</summary>
    <p>Let an external service start the workflows you select and read the runs it starts in {channel}.</p>
    {error && <p role="alert" className="error-banner">{error}</p>}
    {status && <p role="status">{status}</p>}
    {!loaded ? <button type="button" className="button subtle" disabled={busy} onClick={() => void load()}>
      {busy ? "Loading credentials…" : "Load credentials"}
    </button> : <>
      {workflows.length ? <form className="result-actions-form" onSubmit={(event) => { event.preventDefault(); void create(); }}>
        <fieldset disabled={busy || Boolean(secret)}>
          <legend>Create a credential</legend>
          <label><span>Integration name</span><input value={name} required maxLength={100}
            placeholder="Scheduled research job" onChange={(event) => setName(event.target.value)} /></label>
          <p>Select up to 25 workflows.</p>
          {workflows.map((workflow) => <label className="result-action-toggle" key={workflow.id}>
            <input type="checkbox" checked={selection.includes(workflow.id)}
              disabled={selection.length >= 25 && !selection.includes(workflow.id)}
              onChange={(event) => setSelection(event.target.checked
                ? [...selection, workflow.id] : selection.filter((id) => id !== workflow.id))} />
            <span>{workflow.projectName} · {workflow.name}</span>
          </label>)}
          <button className="button primary" type="submit" disabled={!name.trim() || !selection.length}>Create credential</button>
        </fieldset>
      </form> : <p>Save an API workflow in this workspace to create a credential.</p>}
      {secret && <fieldset>
        <legend>Credential created</legend>
        <p>Copy this value to your service’s secret store. Signal shows it once.</p>
        <label><span>Integration credential</span><input readOnly value={secret} autoComplete="off"
          onFocus={(event) => event.currentTarget.select()} /></label>
        <div className="result-action-buttons">
          <button type="button" className="button primary" onClick={() => void navigator.clipboard.writeText(secret)
            .then(() => setStatus("Credential copied."), () => setStatus("Select and copy the credential from the field."))}>Copy credential</button>
          <button type="button" className="button subtle" onClick={() => { setSecret(""); setStatus(""); }}>Done</button>
        </div>
      </fieldset>}
      <h3>Existing credentials</h3>
      {credentials.length === 0 ? <p>No integration credentials yet.</p> : <ul>
        {credentials.map((item) => <li key={item.id}>
          <strong>{item.name}</strong>
          <p>{item.workflowIds.map((id) => workflows.find((workflow) => workflow.id === id)?.name ?? "Unavailable workflow").join(", ")}</p>
          {item.revokedAt ? <span>Revoked</span> : confirm === item.id ? <div>
            <p>Revoke this credential and all of its access tokens?</p>
            <div className="result-action-buttons">
              <button type="button" className="button primary" disabled={busy} onClick={() => void revoke(item.id)}>Revoke credential</button>
              <button type="button" className="button subtle" disabled={busy} onClick={() => setConfirm("")}>Cancel</button>
            </div>
          </div> : <button type="button" className="button subtle" disabled={busy}
            onClick={() => setConfirm(item.id)}>Revoke</button>}
        </li>)}
      </ul>}
    </>}
  </details>;
}
