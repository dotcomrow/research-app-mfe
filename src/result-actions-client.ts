import { submitAsyncOperation } from "./async-operation-client";
import type { JsonObject, ShellRuntimeV1 } from "@dotcomrow/shell-contract";

export type ResultActionCommand = "load" | "save" | "preview" | "test" | "api-save" | "api-integration-workflows" | "integration-credentials" | "finding-load" | "finding-save" | "finding-run" | "dataset-load" | "dataset-save" | "dataset-preview" | "dataset-run" | "dataset-results";
export type ResultActionApi = (
  operation: ResultActionCommand, payload: JsonObject, signal: AbortSignal
) => Promise<JsonObject>;

function record(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}

export function createResultActionsClient(runtime: ShellRuntimeV1): ResultActionApi {
  return async (operation, payload, signal) => {
    const channel = runtime.app.releaseChannel;
    if (channel !== "preview" && channel !== "production") throw new Error("Result actions require a deployed Signal app.");
    if (operation === "integration-credentials") {
      const reply = await runtime.services.graphql.execute<JsonObject>({
        target: "platform-graphql",
        transport: "websocket",
        document: "mutation SignalIntegrationCredentials($input: json!) { signal_integration_credentials(input: $input) }",
        operationName: "SignalIntegrationCredentials",
        variables: { input: payload },
        signal,
        cacheMode: "bypass",
      } as Parameters<typeof runtime.services.graphql.execute<JsonObject>>[0] & { transport: "websocket" });
      if (!reply.ok) throw new Error(reply.error.message);
      const firstError = record(reply.value.errors?.[0]);
      if (typeof firstError.message === "string") throw new Error(firstError.message);
      return record(record(reply.value.data).signal_integration_credentials);
    }
    const { requestId, result } = await submitAsyncOperation(runtime, {
      handler: `signal-${channel}-result-actions`, operation, payload, expiresInSeconds: 60,
    }, signal);
    return operation === "api-integration-workflows" ? { ...result, scopeRequestId: requestId } : result;
  };
}

