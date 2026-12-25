import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transform } from "esbuild";

async function loadModule(file) {
  const source = await readFile(file, "utf8");
  const { code } = await transform(source, { format: "esm", loader: "ts", target: "es2022" });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}

const { aiExtractionFromDefinition, defaultAiExtractionForm, taskQueryDefinition } = await loadModule("src/task-extraction.ts");
const { definition, hydrate, initialDraft, newReviewCondition, ref, reviewFields, sourceOptions } = await loadModule("src/result-action-definition.ts");
const review = { enabled: true, profile: "review-v1" };

test("review analysis is opt-in and leaves custom prompt validation and JSON output intact", () => {
  const fields = { content: "A review" };
  assert.equal(taskQueryDefinition("manual-note", defaultAiExtractionForm, fields).ai_extraction.enabled, false);
  const custom = { enabled: true, prompt: "Extract a quote", output_format: "json", json_schema: { type: "object" } };
  const state = aiExtractionFromDefinition({ ai_extraction: custom });
  assert.equal(state.profile, "custom");
  assert.deepEqual(taskQueryDefinition("manual-note", state, fields), { ...fields, ai_extraction: custom });
  assert.throws(() => taskQueryDefinition("manual-note", { ...state, prompt: " " }, fields), /requires a prompt/);
  assert.throws(() => taskQueryDefinition("manual-note", { ...state, jsonSchema: "[]" }, fields), /JSON object/);
  assert.deepEqual(taskQueryDefinition("manual-note", { ...state, ...review }, fields), { ...fields, ai_extraction: review });
});

test("saved presets can be edited, disabled or replaced without leaking generated settings", () => {
  const fields = { response: { content_path: "text" }, variables: { page: 2 } };
  for (const saved of [review, { ...review, prompt: "Generated", output_format: "json", json_schema: { type: "object" } }]) {
    const query = { ...fields, ai_extraction: saved };
    const state = aiExtractionFromDefinition(query);
    assert.equal(state.profile, "review-v1");
    assert.equal(state.prompt, "");
    assert.equal(state.jsonSchema, "");
    assert.deepEqual(taskQueryDefinition("public-api", state, query), { ...fields, ai_extraction: review });
    const disabled = taskQueryDefinition("public-api", { ...state, enabled: false }, query);
    assert.equal(disabled.ai_extraction.enabled, false);
    assert.ok(!("profile" in disabled.ai_extraction));
    const custom = taskQueryDefinition("public-api", { ...state, profile: "custom", prompt: "New prompt" }, query);
    assert.deepEqual(custom.ai_extraction, { enabled: true, prompt: "New prompt", output_format: "text", json_schema: {} });
  }
});

test("App Store IDs apply only to Apple review tasks and can be cleared without losing the query", () => {
  const source = "apple-app-store";
  const fields = { query: "Timer", country: "us" };
  const trackId = "00123456789012345678";
  const state = { ...defaultAiExtractionForm, ...review, trackId };
  const pinned = taskQueryDefinition(source, state, fields);
  assert.deepEqual(pinned, { ...fields, track_id: trackId, ai_extraction: review });
  assert.equal(aiExtractionFromDefinition(pinned).trackId, trackId);
  assert.deepEqual(taskQueryDefinition(source, { ...state, trackId: "" }, pinned), { ...fields, ai_extraction: review });
  assert.equal(taskQueryDefinition(source, { ...state, enabled: false }, pinned).track_id, undefined);
  assert.equal(taskQueryDefinition("manual-note", state, {}).track_id, undefined);
  for (const invalid of ["id1234", "123-456", "0".repeat(21)]) {
    assert.throws(() => taskQueryDefinition(source, { ...state, trackId: invalid }, fields), /1 to 20 digits/);
  }
});

test("review filters and notification fields survive save and preview without becoming summary matches", () => {
  assert.deepEqual(reviewFields.map((field) => field.key), [
    "paymentEvidence", "stance", "paidFor", "problemKey", "problem", "workaround", "outcome", "reason", "evidenceQuote",
  ]);
  assert.deepEqual(reviewFields[0].choices, ["yes", "no", "unclear"]);
  assert.deepEqual(reviewFields[1].choices, ["problem", "benefit", "mixed", "neutral"]);
  const reviews = reviewFields.map((field) => {
    const condition = newReviewCondition(field);
    assert.deepEqual(condition.path, [field.key]);
    assert.equal(condition.operator, field.choices ? "equals" : "contains");
    assert.ok(sourceOptions.some(({ from, key }) => from === "result" && key === field.key));
    return { ...condition, value: field.choices?.[0] ?? "billing" };
  });
  const draft = { ...initialDraft, reviews, subject: ref("result", "problem"), body: ref("result", "evidenceQuote") };
  const saved = definition(draft);
  assert.deepEqual(saved.when.conditions, [{ path: ["confidence"], operator: "atLeast", value: 0.8 }, ...reviews]);
  assert.deepEqual(hydrate({ workflow: { name: draft.name, enabled: false, revision: 0, definition: saved } }), draft);
  const legacy = { ...initialDraft, contains: "billing" };
  assert.deepEqual(hydrate({ workflow: { name: legacy.name, enabled: false, revision: 0, definition: definition(legacy) } }), legacy);
});

test("both task forms offer the preset and the question shortcut leaves submission to the user", async () => {
  const ui = await readFile("src/live-research-app.tsx", "utf8");
  assert.match(ui, /<AiExtractionFields sourceType=\{sourceTypeKey\}/);
  assert.match(ui, /<AiExtractionFields sourceType=\{task\.source_type_key\}/);
  assert.match(ui, /Rerunning a task skips unchanged reviews/);
  assert.match(ui, /Which recurring software problems are people paying to solve\?/);
  assert.match(ui, /!guidedQuestion && !question\.trim\(\) && <button type="button"[^>]*=> \{\s*setQuestion\(opportunityQuestion\);/);
});
