import type { JsonObject, ShellRuntimeV1 } from "@dotcomrow/shell-contract";

function record(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}

export async function submitAsyncOperation(
  runtime: ShellRuntimeV1,
  { handler, operation, payload, expiresInSeconds }: {
    handler: string;
    operation: string;
    payload: JsonObject;
    expiresInSeconds: number;
  },
  signal: AbortSignal,
): Promise<{ requestId: string; result: JsonObject }> {
  const requestId = crypto.randomUUID();
  const reply = await runtime.services.graphql.execute<JsonObject>({
    target: "platform-graphql",
    transport: "websocket",
    document: "mutation SubmitPlatformOperation($input: json!) { publish_async_request(input: $input) }",
    operationName: "SubmitPlatformOperation",
    variables: { input: { request_id: requestId, handler, operation, payload, expires_in_seconds: expiresInSeconds } },
    idempotencyKey: requestId,
    signal,
    cacheMode: "bypass",
  } as Parameters<typeof runtime.services.graphql.execute<JsonObject>>[0] & { transport: "websocket" });
  if (!reply.ok) throw new Error(reply.error.message);
  const firstError = record(reply.value.errors?.[0]);
  if (typeof firstError.message === "string") throw new Error(firstError.message);
  const accepted = record(record(reply.value.data).publish_async_request);
  if (accepted.request_id !== requestId) throw new Error("Signal could not queue this request.");
  return new Promise<{ requestId: string; result: JsonObject }>((resolve, reject) => {
    const abort = () => finish(new DOMException("The request was cancelled.", "AbortError"));
    const watch = new AbortController();
    let finished = false;
    const timer = setTimeout(() => finish(new Error("Signal did not return a result in time. Refresh before retrying.")), (expiresInSeconds + 5) * 1000);
    function finish(result: Error | JsonObject) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      watch.abort();
      signal.removeEventListener("abort", abort);
      if (result instanceof Error) reject(result); else resolve({ requestId, result });
    }
    if (signal.aborted) { abort(); return; }
    signal.addEventListener("abort", abort, { once: true });
    void Promise.resolve(runtime.services.operations.subscribe(requestId, (receipt) => {
      if (receipt.state === "succeeded") {
        finish(record(receipt.result));
      }
      else if (["failed", "cancelled", "expired", "dead-lettered"].includes(receipt.state)) {
        const detail = record(receipt);
        const error = record(detail.error);
        finish(new Error(typeof error.message === "string" ? error.message : "Signal could not complete this request."));
      }
    }, { signal: watch.signal })).catch(() => finish(new Error("Signal could not watch this request.")));
  });
}
