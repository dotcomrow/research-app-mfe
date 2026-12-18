import type { ShellRuntimeV1 } from "@dotcomrow/shell-contract";
import { submitAsyncOperation } from "./async-operation-client";

export const FEEDBACK_KINDS = {
  feedback: "General feedback",
  "feature-request": "Feature request",
  "bug-report": "Bug report",
  complaint: "Complaint",
  other: "Other",
} as const;

export type FeedbackKind = keyof typeof FEEDBACK_KINDS;

export type FeedbackInput = {
  submissionId: string;
  kind: FeedbackKind;
  subject: string;
  message: string;
};

export function createFeedbackClient(runtime: ShellRuntimeV1, channel: "preview" | "production") {
  return async (payload: FeedbackInput, signal: AbortSignal): Promise<string> => {
    const { result } = await submitAsyncOperation(runtime, {
      handler: `signal-${channel}-feedback`,
      operation: "submit",
      payload,
      expiresInSeconds: 120,
    }, signal);
    if (typeof result.reference !== "string" || !/^[1-9][0-9]*$/.test(result.reference)) {
      throw new Error("Signal could not confirm delivery. You can retry this submission.");
    }
    return result.reference;
  };
}
