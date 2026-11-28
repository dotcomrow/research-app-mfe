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

export function createScopedPreferences(
  service: PreferencesService,
  scope: string[],
): {
  read(): Promise<JsonObject | null>;
  write(value: JsonObject): Promise<void>;
} {
  if (!scope.length || scope.some((key) => !key)) {
    throw new Error("Preference scope must contain at least one non-empty key.");
  }
  const path = `/${scope.map(pointerToken).join("/")}`;

  return {
    async read() {
      const result = await service.get();
      if (!result.ok) throw new Error(`Unable to read preferences: ${result.error.message}`);
      let current: unknown = result.value?.preferences;
      for (const key of scope) current = asRecord(current)?.[key];
      return asRecord(current);
    },

    async write(value) {
      let result = await service.set(path, value);
      if (result.ok) return;
      if (result.error.code !== "NOT_FOUND") {
        throw new Error(`Unable to save preferences: ${result.error.message}`);
      }

      result = await service.create(initialDocument(scope, value));
      if (result.ok) return;
      if (result.error.code === "CONFLICT") {
        const retry = await service.set(path, value);
        if (retry.ok) return;
        throw new Error(`Unable to save preferences: ${retry.error.message}`);
      }
      throw new Error(`Unable to save preferences: ${result.error.message}`);
    },
  };
}
