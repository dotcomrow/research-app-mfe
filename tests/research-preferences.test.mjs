import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transform } from "esbuild";

const source = await readFile("src/research-preferences.ts", "utf8");
const compiled = await transform(source, { format: "esm", loader: "ts", target: "es2022" });
const preferencesModule = await import(`data:text/javascript;base64,${Buffer.from(compiled.code).toString("base64")}`);
const { defaultResearchPreferences, parseResearchPreferences } = preferencesModule;

test("preserves a hidden guide choice from a legacy preference record", () => {
  assert.deepEqual(parseResearchPreferences(JSON.stringify({ guidedSetupEnabled: false })), {
    ...defaultResearchPreferences,
    guidedSetupEnabled: false,
  });
});

test("uses valid saved font preferences and defaults missing font preferences", () => {
  assert.deepEqual(parseResearchPreferences(JSON.stringify({
    version: 1,
    guidedSetupEnabled: true,
    interfaceFontSize: "large",
    contentFontSize: "not-a-size",
    dialogFontSize: "extra-large",
  })), {
    version: 1,
    guidedSetupEnabled: true,
    interfaceFontSize: "large",
    contentFontSize: "standard",
    dialogFontSize: "extra-large",
  });
});

test("rejects corrupt and unsupported preference records", () => {
  assert.equal(parseResearchPreferences("not json"), null);
  assert.equal(parseResearchPreferences(JSON.stringify({ version: 2, guidedSetupEnabled: false })), null);
  assert.equal(parseResearchPreferences(JSON.stringify({ version: 1, guidedSetupEnabled: "false" })), null);
});
