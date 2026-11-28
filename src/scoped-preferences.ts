import type { JsonObject, PreferencesService } from "@dotcomrow/shell-contract";

function asRecord(value: unknown): JsonObject | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonObject
    : null;
}

function pointerToken(value: string): string {
  return value.replace(/~/g, "~0").replace(/\//g, "~1");
}

function initialDocument(scope: string[], value: JsonObject): JsonObject {
  return scope.reduceRight<JsonObject>((child, key) => ({ [key]: child }), value);
}

function scopedValue(preferences: JsonObject, scope: string[]): JsonObject | null {
  let current: unknown = preferences;
  for (const key of scope) current = asRecord(current)?.[key];
  return asRecord(current);
}

function requireReloadedScope(preferences: JsonObject, scope: string[]): JsonObject {
  const value = scopedValue(preferences, scope);
  if (!value) throw new Error("Unable to reload the saved preference scope.");
  return value;
}

export function createScopedPreferences(
  service: PreferencesService,
  scope: string[],
): {
  read(): Promise<JsonObject | null>;
  write(value: JsonObject): Promise<JsonObject>;
} {
  if (!scope.length || scope.some((key) => !key)) {
    throw new Error("Preference scope must contain at least one non-empty key.");
  }
  const path = `/${scope.map(pointerToken).join("/")}`;

  return {
    async read() {
      const result = await service.get();
      if (!result.ok) throw new Error(`Unable to read preferences: ${result.error.message}`);
      return result.value ? scopedValue(result.value.preferences, scope) : null;
    },

    async write(value) {
      let result = await service.set(path, value);
      if (result.ok) return requireReloadedScope(result.value.preferences, scope);
      if (result.error.code !== "NOT_FOUND") {
        throw new Error(`Unable to save preferences: ${result.error.message}`);
      }

      result = await service.create(initialDocument(scope, value));
      if (result.ok) return requireReloadedScope(result.value.preferences, scope);
      if (result.error.code === "CONFLICT") {
        const retry = await service.set(path, value);
        if (retry.ok) return requireReloadedScope(retry.value.preferences, scope);
        throw new Error(`Unable to save preferences: ${retry.error.message}`);
      }
      throw new Error(`Unable to save preferences: ${result.error.message}`);
    },
  };
}
