import { readFile } from "node:fs/promises";
import { assertValidModuleManifest } from "@dotcomrow/shell-contract";

const manifest = JSON.parse(await readFile("module.contract.json", "utf8"));
const definition = JSON.parse(await readFile("module.definition.json", "utf8"));
const seed = JSON.parse(await readFile("directus/cms-module.seed.json", "utf8"));
const runtime = [
  await readFile("src/index.ts", "utf8"),
  await readFile("src/research-app.tsx", "utf8"),
  await readFile("src/signal-app.tsx", "utf8"),
  await readFile("src/live-research-app.tsx", "utf8"),
  await readFile("src/research-api.ts", "utf8"),
].join("\n");

assertValidModuleManifest(manifest);
if (manifest.identity.moduleKey !== definition.module_key || manifest.identity.moduleKey !== seed.module_key) throw new Error("Module key must match the contract, compatibility definition, and Directus seed.");
if (manifest.execution.entry !== "./mfe-research-intelligence.js" || manifest.execution.exportName !== "contractModuleDefinition") throw new Error("Contract execution entry or export name is incorrect.");
if (manifest.contract.supported.minimum !== "1.7.0" || definition.contract_version !== "1.7.0") throw new Error("Research MFE must require shell contract protocol 1.7.0.");
const graphqlCapability = manifest.capabilities.find((capability) => capability.name === "graphql");
if (graphqlCapability?.level !== "required" || !graphqlCapability?.configuration?.targets?.includes("platform-graphql")) throw new Error("Research MFE must use the shell-owned platform GraphQL target.");
if (manifest.capabilities.some((capability) => capability.name === "http")) throw new Error("Research MFE must not declare a browser HTTP path to the private Gravitee runtime.");
for (const forbidden of ["localStorage", "sessionStorage", "serviceWorker.register", "pushManager.subscribe", "new EventSource", "new WebSocket"]) {
  if (runtime.includes(forbidden)) throw new Error(`Contract runtime contains forbidden browser ownership marker: ${forbidden}`);
}
if (/\bfetch\s*\(/.test(runtime)) throw new Error("Contract runtime must not issue direct fetch requests.");
if (!runtime.includes("runtime.services.navigation") || !runtime.includes("runtime.services.toasts") || !runtime.includes("runtime.services.graphql.execute")) throw new Error("Contract runtime must use shell-owned navigation, toast, and GraphQL services.");
console.log("Validated research MFE contract and shell ownership boundaries.");
