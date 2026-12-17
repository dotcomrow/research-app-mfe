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
  const endpoint = channel === "preview" ? "research-preview.suncoast.systems" : "research.suncoast.systems";
  const handler = `signal-${channel}-result-actions`;
  const appSlug = channel === "preview" ? "research-preview" : "research";
  const exchangeBody = JSON.stringify({ app_slug: appSlug, request_hasura_claims: true }, null, 2);
  const common = { workspaceId, projectId, workflowId: workflowId ?? "<save a workflow first>" };
  const variables = (operation: string, payload: object) => JSON.stringify({
    input: { request_id: "<new UUID v4>", handler, operation, expires_in_seconds: 60, payload: { ...common, ...payload } },
  }, null, 2);

  return <details className="api-workflow-example">
    <summary>GraphQL integration guide</summary>
    <p>Start and read runs through Signal’s GraphQL service. Sign in with the Google account that owns the workflow and has Signal access in this environment.</p>
    <details className="api-workflow-example">
      <summary>Get a GraphQL access token</summary>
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
    <label><span>GraphQL endpoint</span><input readOnly value={`https://${endpoint}/graphql`}
      onFocus={(event) => event.currentTarget.select()} /></label>
    <p>For an HTTPS GraphQL request, send <code>Authorization: Bearer &lt;access-token&gt;</code> and <code>Content-Type: application/json</code>. Send the GraphQL document as <code>query</code> and its variables as <code>variables</code>.</p>
    <h3>Start a run</h3>
    <pre>{submit}</pre>
    <pre>{variables("api-run", { idempotencyKey: "your-system-run-001", input: { [inputField]: "example" } })}</pre>
    <p>Use a fresh UUID v4 for each GraphQL operation. When retrying the same workflow invocation, keep its <code>idempotencyKey</code> and input unchanged. The mutation acknowledges the request. Its receipt returns the workflow <code>runId</code>.</p>
    <h3>Watch the operation receipt</h3>
    <p>Use the same access token when connecting to <code>{`wss://${endpoint}/graphql`}</code> with <code>graphql-transport-ws</code>. Pass the mutation’s <code>request_id</code> as <code>requestId</code>. For an HTTPS read, use a <code>query</code> with the same receipt fields.</p>
    <pre>{JSON.stringify({
      type: "connection_init", payload: { headers: { Authorization: "Bearer <access-token>" } },
    }, null, 2)}</pre>
    <pre>{receipt}</pre>
    <h3>Read the workflow output</h3>
    <p>Submit the same mutation with these variables. Watch its own receipt for the run state and mapped <code>output</code>. Check <code>error_payload</code> for operation failures and <code>response_payload.error</code> for workflow errors.</p>
    <pre>{variables("api-run-status", { runId: "<runId from the start receipt>" })}</pre>
  </details>;
}
