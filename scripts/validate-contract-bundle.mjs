import { readFile } from "node:fs/promises";

const bundle = await readFile("dist/mfe-research-intelligence.js", "utf8");
const manifest = JSON.parse(await readFile("dist/module.contract.json", "utf8"));
for (const marker of ["localStorage", "sessionStorage", "serviceWorker.register", "pushManager.subscribe", "new EventSource", "new WebSocket"]) {
  if (bundle.includes(marker)) throw new Error(`Built bundle contains forbidden ownership marker: ${marker}`);
}
if (/\bfetch\s*\(/.test(bundle)) throw new Error("Built bundle must not issue direct fetch requests.");
if (manifest.identity.moduleKey !== "mfe-research-intelligence") throw new Error("Built manifest module key is incorrect.");
if (!bundle.includes("contractModuleDefinition")) throw new Error("Built bundle does not expose the contract module definition.");
console.log("Validated research MFE bundle and contract artifact.");
