import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
test("contract, definition, and Directus seed share the stable module identity", async () => {
  const [manifest, definition, seed] = await Promise.all([readJson("module.contract.json"), readJson("module.definition.json"), readJson("directus/cms-module.seed.json")]);
  assert.equal(manifest.identity.moduleKey, "mfe-research-intelligence");
  assert.equal(definition.module_key, manifest.identity.moduleKey);
  assert.equal(seed.module_key, manifest.identity.moduleKey);
  assert.equal(definition.component_type, "mfe.research.intelligence");
  const http = manifest.capabilities.find((capability) => capability.name === "http");
  assert.equal(http.level, "required");
  assert.deepEqual(http.configuration.targets, ["research-intelligence"]);
  assert.deepEqual(http.configuration.targetBindings, {
    "research-intelligence": { baseUrl: "/research", credentialMode: "session" },
  });
});
