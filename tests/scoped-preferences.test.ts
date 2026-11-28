import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject, PreferencesService } from "@dotcomrow/shell-contract";
import { createScopedPreferences } from "../src/scoped-preferences";

function service(overrides: Partial<PreferencesService> = {}): PreferencesService {
  return {
    async get() {
      return { ok: true, value: null };
    },
    async create(preferences) {
      return { ok: true, value: { userId: "github:1", preferences } };
    },
    async set(_path, value) {
      return { ok: true, value: { userId: "github:1", preferences: value as JsonObject } };
    },
    async delete() {
      return { ok: true, value: null };
    },
    ...overrides,
  };
}

test("reads only the application's preference scope", async () => {
  const scoped = createScopedPreferences(service({
    async get() {
      return {
        ok: true,
        value: {
          userId: "github:1",
          preferences: {
            applications: {
              internal: { sorting: { order: "newest" } },
              research: { theme: "dark" },
            },
          },
        },
      };
    },
  }), ["applications", "research"]);

  assert.deepEqual(await scoped.read(), { theme: "dark" });
});

test("sets the scoped JSON pointer without replacing other applications", async () => {
  const calls: unknown[] = [];
  const scoped = createScopedPreferences(service({
    async set(path, value) {
      calls.push([path, value]);
      return {
        ok: true,
        value: { userId: "github:1", preferences: { applications: { research: value } } },
      };
    },
  }), ["applications", "research"]);

  assert.deepEqual(await scoped.write({ theme: "light" }), { theme: "light" });
  assert.deepEqual(calls, [["/applications/research", { theme: "light" }]]);
});

test("creates the preference document when the user has no entry", async () => {
  const calls: unknown[] = [];
  const scoped = createScopedPreferences(service({
    async set(path, value) {
      calls.push(["set", path, value]);
      return { ok: false, error: { code: "NOT_FOUND", message: "missing", retryable: false } };
    },
    async create(preferences) {
      calls.push(["create", preferences]);
      return { ok: true, value: { userId: "github:1", preferences } };
    },
  }), ["applications", "internal"]);

  await scoped.write({ sorting: { order: "newest" } });
  assert.deepEqual(calls, [
    ["set", "/applications/internal", { sorting: { order: "newest" } }],
    ["create", { applications: { internal: { sorting: { order: "newest" } } } }],
  ]);
});

test("retries the scoped update when another app creates the document first", async () => {
  let setCount = 0;
  const scoped = createScopedPreferences(service({
    async set(_path, value) {
      setCount += 1;
      return setCount === 1
        ? { ok: false, error: { code: "NOT_FOUND", message: "missing", retryable: false } }
        : {
            ok: true,
            value: { userId: "github:1", preferences: { applications: { research: value } } },
          };
    },
    async create() {
      return { ok: false, error: { code: "CONFLICT", message: "created concurrently", retryable: false } };
    },
  }), ["applications", "research"]);

  await scoped.write({ theme: "dark" });
  assert.equal(setCount, 2);
});

