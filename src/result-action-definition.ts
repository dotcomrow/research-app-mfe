import type { JsonObject } from "@dotcomrow/shell-contract";

export const reviewFields = [
  { key: "paymentEvidence", label: "Payment evidence", choices: ["yes", "no", "unclear"] },
  { key: "stance", label: "Stance", choices: ["problem", "benefit", "mixed", "neutral"] },
  { key: "paidFor", label: "What the reviewer paid for" },
  { key: "problemKey", label: "Problem key" },
  { key: "problem", label: "Problem" },
  { key: "workaround", label: "Workaround" },
  { key: "outcome", label: "Outcome" },
  { key: "reason", label: "Reason" },
  { key: "evidenceQuote", label: "Evidence quote" },
] as const;

type ReviewField = typeof reviewFields[number];
export type ReviewCondition = { path: [ReviewField["key"]]; operator: "equals" | "contains"; value: string };

export function newReviewCondition(field: ReviewField): ReviewCondition {
  return "choices" in field
    ? { path: [field.key], operator: "equals", value: field.choices[0] }
    : { path: [field.key], operator: "contains", value: "" };
}

export type Binding = { literal: string } | { reference: { from: string; path: string[] } };
export type MapBlock = { id: string; input: Binding };
export type Draft = {
  name: string; revision: number; enabled: boolean; threshold: string; contains: string;
  reviews: ReviewCondition[]; maps: MapBlock[]; subject: Binding; body: Binding;
};
export type Option = { from: string; key: string; label: string };

export const sourceOptions: Option[] = [
  { from: "result", key: "title", label: "Result title" },
  { from: "result", key: "summary", label: "Result summary" },
  { from: "result", key: "source", label: "Source type" },
  ...reviewFields.map(({ key, label }) => ({ from: "result", key, label: `Review · ${label}` })),
];
export const ref = (from: string, key: string): Binding => ({ reference: { from, path: [key] } });
export const initialDraft: Draft = {
  name: "Notify me about matching results", revision: 0, enabled: false, threshold: "0.8", contains: "",
  reviews: [], maps: [], subject: ref("result", "title"), body: ref("result", "summary"),
};

export function definition(draft: Draft) {
  return {
    version: 1, trigger: "research.processing.succeeded",
    when: { match: "all", conditions: [
      ...(draft.threshold.trim() ? [{ path: ["confidence"], operator: "atLeast", value: Number(draft.threshold) }] : []),
      ...(draft.contains.trim() ? [{ path: ["summary"], operator: "contains", value: draft.contains.trim() }] : []),
      ...draft.reviews,
    ] },
    steps: [
      ...draft.maps.map((block) => ({ id: block.id, action: "map", inputs: { value: block.input } })),
      { id: "notify", action: "notify", inputs: { subject: draft.subject, body: draft.body } },
    ],
  };
}

export function hydrate(reply: JsonObject): Draft {
  if (!reply.workflow) return initialDraft;
  const saved = reply.workflow as unknown as {
    name: string; revision: number; enabled: boolean;
    definition: {
      when: { conditions: Array<{ path: string[]; operator: string; value: number | string }> };
      steps: Array<{ id: string; action: string; inputs: Record<string, Binding> }>;
    };
  };
  const conditions = saved.definition.when.conditions;
  const notify = saved.definition.steps.find((step) => step.action === "notify");
  return {
    name: saved.name, revision: saved.revision, enabled: saved.enabled,
    threshold: String(conditions.find((condition) => condition.path[0] === "confidence" && condition.operator === "atLeast")?.value ?? ""),
    contains: String(conditions.find((condition) => condition.path[0] === "summary" && condition.operator === "contains")?.value ?? ""),
    reviews: conditions.filter((condition): condition is ReviewCondition =>
      condition.path.length === 1 && reviewFields.some((field) => field.key === condition.path[0]) &&
      (condition.operator === "equals" || condition.operator === "contains") && typeof condition.value === "string"),
    maps: saved.definition.steps.flatMap((step) => step.action === "map" && step.inputs.value
      ? [{ id: step.id, input: step.inputs.value }] : []),
    subject: notify?.inputs.subject ?? initialDraft.subject,
    body: notify?.inputs.body ?? initialDraft.body,
  };
}
