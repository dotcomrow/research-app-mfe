import React from "react";

const oidc = "https://auth.suncoast.systems/realms/external/protocol/openid-connect";
const tokenExchangeEndpoint = "https://login.suncoast.systems/v1/auth/token-exchange";

const submit = `mutation SubmitSignalWorkflow($input: json!) {
  publish_async_request(input: $input)
}`;
const receipt = `subscription WatchSignalOperation($requestId: String!) {
  graphql_client_async_messages(
    where: { request_id: { _eq: $requestId } }
    limit: 1
  ) {
    request_id
    status
    response_payload
    error_payload
  }
}`;

export function WorkflowGraphqlDocs({ channel, workspaceId, projectId, workflowId, inputField }: {
  channel: "preview" | "production";
  workspaceId: string;
  projectId: string;
  workflowId?: string;
  inputField: string;
}) {
  const graphql = new URL("/graphql", window.location.origin);
  const socket = new URL(graphql);
  socket.protocol = graphql.protocol === "https:" ? "wss:" : "ws:";
  const handler = `signal-${channel}-result-actions`;
  const appSlug = channel === "preview" ? "research-preview" : "research";
  const exchangeBody = JSON.stringify({ app_slug: appSlug, request_hasura_claims: true }, null, 2);
  const common = { workspaceId, projectId, workflowId: workflowId ?? "<save a workflow first>" };
  const variables = (operation: string, payload: object) => JSON.stringify({
    input: { request_id: "<new UUID v4>", handler, operation, expires_in_seconds: 60, payload: { ...common, ...payload } },
  }, null, 2);

  const nodeExample = `import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";

const endpoint = ${JSON.stringify(graphql.href)};
const handler = ${JSON.stringify(handler)};
const workflow = ${JSON.stringify(common, null, 2)};
const credential = process.env.SIGNAL_INTEGRATION_CREDENTIAL;
const jobId = process.env.SIGNAL_JOB_ID;
if (!credential || !jobId) {
  throw new Error("Set SIGNAL_INTEGRATION_CREDENTIAL and SIGNAL_JOB_ID.");
}

const send = globalThis.fetch;
async function graphql(bearer, query, variables = {}) {
  const response = await send(endpoint, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + bearer,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok || result.errors?.length) {
    throw new Error(result.errors?.[0]?.message ?? "Signal HTTP " + response.status);
  }
  return result.data;
}

let token;
let refreshAfter = 0;
async function accessToken() {
  if (Date.now() >= refreshAfter) {
    const data = await graphql(credential, "mutation { exchange_signal_integration_token }");
    token = data.exchange_signal_integration_token;
    refreshAfter = Date.now() + (token.expires_in - 30) * 1000;
  }
  return token.access_token;
}

async function request(operation, payload) {
  const requestId = randomUUID();
  await graphql(await accessToken(), ${JSON.stringify(submit)}, {
    input: {
      request_id: requestId, handler, operation, expires_in_seconds: 60,
      payload: { ...workflow, ...payload },
    },
  });
  const receipt = ${JSON.stringify(receipt.replace("subscription", "query"))};
  for (let attempt = 0; attempt < 25; attempt++) {
    const data = await graphql(await accessToken(), receipt, { requestId });
    const row = data.graphql_client_async_messages[0];
    if (["succeeded", "completed"].includes(row?.status)) {
      const result = row.response_payload;
      if (result?.error && !result.status) throw new Error(result.error);
      return result;
    }
    if (["failed", "error", "cancelled", "expired", "dead-lettered"].includes(row?.status)) {
      throw new Error(row.error_payload?.message ?? row.status);
    }
    await wait(2000);
  }
  throw new Error("Signal did not return a receipt in time.");
}

const run = await request("api-run", {
  idempotencyKey: jobId,
  input: ${JSON.stringify({ [inputField]: "example" })},
});
for (let attempt = 0; attempt < 20; attempt++) {
  const result = await request("api-run-status", { runId: run.runId });
  if (!["queued", "running"].includes(result.status)) {
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.status === "succeeded" ? 0 : 1;
    break;
  }
  if (attempt === 19) throw new Error("Run still pending: " + run.runId);
  await wait(3000);
}`;

  return <details className="api-workflow-example">
    <summary>GraphQL integration guide</summary>
    <p>Start and read runs through Signal’s GraphQL service. Use an integration credential for unattended services or sign in with the Google account that owns the workflow and has Signal access in this environment.</p>
    <details className="api-workflow-example">
      <summary>Connect an unattended service</summary>
      <ol>
        <li>Create a credential under <strong>Integration credentials</strong> and select the workflows this service can run.</li>
        <li>Store the credential in the service’s secret store. Send a GraphQL mutation to the endpoint below with
          <code> Authorization: Bearer &lt;integration credential&gt;</code>.</li>
      </ol>
      <pre>{"mutation { exchange_signal_integration_token }"}</pre>
      <p>The response includes <code>access_token</code> and <code>expires_in</code>. Use the access token as the bearer for workflow calls.
        Reuse it until near expiry, then repeat the exchange with the integration credential. Revoking the credential also revokes its access tokens.
        Work that Signal already accepted can finish.</p>
      {workflowId ? <details>
        <summary>Node.js example</summary>
        <p>Save this example as <code>signal.mjs</code>. Set <code>SIGNAL_INTEGRATION_CREDENTIAL</code> through your service’s secret store,
          and set <code>SIGNAL_JOB_ID</code> to a stable identifier for this job. Run <code>node signal.mjs</code> with Node.js 22 or later.
          Reuse the job ID and the same input to retry a run.</p>
        <pre>{nodeExample}</pre>
      </details> : <p>Save this workflow to see a runnable example with its identifiers filled in.</p>}
    </details>
    <details className="api-workflow-example">
      <summary>Get a GraphQL access token with Google sign-in</summary>
      <ol>
        <li>
          <p>In a local OAuth-capable API client, choose <strong>Authorization Code with PKCE (S256)</strong>. Configure the client to listen at <code>http://localhost:8080/callback</code> and enter these settings.</p>
          <dl>
            <dt>Client ID</dt><dd><code>auth-gateway-public</code></dd>
            <dt>Authorization URL</dt><dd><code>{oidc}/auth</code></dd>
            <dt>Token URL</dt><dd><code>{oidc}/token</code></dd>
            <dt>Scope</dt><dd><code>openid profile email</code></dd>
            <dt>Client authentication</dt><dd>Public client. Leave the client secret blank.</dd>
          </dl>
          <p>Start authorization and choose <strong>Sign in with Google</strong>. Save the returned <code>access_token</code> in a private variable in your API client.</p>
        </li>
        <li>
          <p>Exchange the OAuth access token for a GraphQL access token. Send <code>POST</code> to <code>{tokenExchangeEndpoint}</code> with <code>Authorization: Bearer &lt;OAuth access token&gt;</code>, <code>Content-Type: application/json</code>, and this body.</p>
          <pre>{exchangeBody}</pre>
        </li>
        <li>
          <p>Use the exchange response’s <code>access_token</code> for the GraphQL requests and WebSocket subscription below. When it expires, exchange a fresh OAuth access token. Keep both tokens in private client variables.</p>
        </li>
      </ol>
    </details>
    <label><span>GraphQL endpoint</span><input readOnly value={graphql.href}
      onFocus={(event) => event.currentTarget.select()} /></label>
    <p>For an HTTPS GraphQL request, send <code>Authorization: Bearer &lt;access-token&gt;</code> and <code>Content-Type: application/json</code>. Send the GraphQL document as <code>query</code> and its variables as <code>variables</code>.</p>
    <h3>Start a run</h3>
    <pre>{submit}</pre>
    <pre>{variables("api-run", { idempotencyKey: "your-system-run-001", input: { [inputField]: "example" } })}</pre>
    <p>Use a fresh UUID v4 for each GraphQL operation. When retrying the same workflow invocation, keep its <code>idempotencyKey</code> and input unchanged. The mutation acknowledges the request. Its receipt returns the workflow <code>runId</code>.</p>
    <h3>Watch the operation receipt</h3>
    <p>Use the same access token when connecting to <code>{socket.href}</code> with <code>graphql-transport-ws</code>. Pass the mutation’s <code>request_id</code> as <code>requestId</code>. For an HTTPS read, use a <code>query</code> with the same receipt fields.</p>
    <pre>{JSON.stringify({
      type: "connection_init", payload: { headers: { Authorization: "Bearer <access-token>" } },
    }, null, 2)}</pre>
    <pre>{receipt}</pre>
    <h3>Read the workflow output</h3>
    <p>Submit the same mutation with these variables. Watch its own receipt for the run state and mapped <code>output</code>. Check <code>error_payload</code> for operation failures and <code>response_payload.error</code> for workflow errors.</p>
    <pre>{variables("api-run-status", { runId: "<runId from the start receipt>" })}</pre>
  </details>;
}
