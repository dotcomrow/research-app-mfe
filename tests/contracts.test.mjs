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
  const graphql = manifest.capabilities.find((capability) => capability.name === "graphql");
  assert.equal(graphql.level, "required");
  assert.deepEqual(graphql.configuration.targets, ["platform-graphql"]);
  assert.equal(graphql.configuration.platformGraphqlHasuraExchange, true);
  assert.equal(manifest.capabilities.some((capability) => capability.name === "http"), false);
  assert.deepEqual(manifest.security.requiredRoles, ["research_application_users"]);
});

test("research actions use the shell-owned shared GraphQL WebSocket", async () => {
  const source = await readFile("src/research-api.ts", "utf8");
  assert.match(source, /target:\s*"platform-graphql",\s*transport:\s*"websocket",/);
  assert.doesNotMatch(source, /new\s+WebSocket\s*\(/);
});
