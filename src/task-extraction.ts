import type { JsonObject, JsonValue } from "@dotcomrow/shell-contract";

export type AiExtractionFormState = {
  enabled: boolean;
  profile: "custom" | "review-v1";
  trackId: string;
  prompt: string;
  outputFormat: "text" | "json";
  jsonSchema: string;
};

export const defaultAiExtractionForm: AiExtractionFormState = {
  enabled: false, profile: "custom", trackId: "", prompt: "", outputFormat: "text", jsonSchema: "",
};

export function parseJsonObject(value: string, label: string): JsonObject {
  const parsed = JSON.parse(value || "{}");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(`${label} must be a JSON object.`);
  return parsed as JsonObject;
}

function asObject(value: JsonValue | undefined): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

export function aiExtractionFromDefinition(definition: JsonValue): AiExtractionFormState {
  const query = asObject(definition);
  const extraction = asObject(query.ai_extraction);
  const enabled = extraction.enabled === true;
  const trackId = String(query.track_id ?? "");
  // A saved preset may include a server-generated prompt and schema. Keep them out of the custom editor.
  if (extraction.profile === "review-v1") {
    return { ...defaultAiExtractionForm, enabled, trackId, profile: "review-v1" };
  }
  const schema = asObject(extraction.json_schema);
  return {
    enabled, trackId, profile: "custom", prompt: String(extraction.prompt ?? ""),
    outputFormat: extraction.output_format === "json" ? "json" : "text",
    jsonSchema: Object.keys(schema).length ? JSON.stringify(schema, null, 2) : "",
  };
}

function aiExtractionDefinition(form: AiExtractionFormState): JsonObject {
  if (!form.enabled) return { enabled: false, prompt: "", output_format: form.outputFormat, json_schema: {} };
  if (form.profile === "review-v1") return { enabled: true, profile: form.profile };
  if (!form.prompt.trim()) throw new Error("OpenWebUI extraction requires a prompt describing the information to extract.");
  return {
    enabled: true, prompt: form.prompt.trim(), output_format: form.outputFormat,
    json_schema: form.outputFormat === "json" && form.jsonSchema.trim() ? parseJsonObject(form.jsonSchema, "Extraction JSON schema") : {},
  };
}

export function isAppleReview(sourceType: string, form: AiExtractionFormState): boolean {
  return sourceType === "apple-app-store" && form.enabled && form.profile === "review-v1";
}

export function taskQueryDefinition(sourceType: string, form: AiExtractionFormState, fields: JsonObject): JsonObject {
  const query: JsonObject = { ...fields, ai_extraction: aiExtractionDefinition(form) };
  if (isAppleReview(sourceType, form)) {
    const trackId = form.trackId.trim();
    if (trackId && !/^[0-9]{1,20}$/.test(trackId)) throw new Error("Enter an App Store ID with 1 to 20 digits.");
    if (trackId) query.track_id = trackId;
    else delete query.track_id;
  } else if (sourceType === "apple-app-store" && asObject(fields.ai_extraction).profile === "review-v1") {
    delete query.track_id;
  }
  return query;
}
