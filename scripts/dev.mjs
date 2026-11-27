import { context } from "esbuild";
import { asEsbuildDefines, readEnvironment } from "./env.mjs";

const env = readEnvironment("local");
const define = asEsbuildDefines(env, { moduleVersion: "0.1.0", version: "0.1.0-local", mode: "local" });
const port = Number.parseInt(env.MFE_PREVIEW_PORT || "4174", 10) || 4174;
const shared = { bundle: true, platform: "browser", target: "es2020", sourcemap: true, loader: { ".css": "text" }, define };
const moduleContext = await context({ ...shared, entryPoints: ["src/index.ts"], format: "iife", globalName: "ResearchAppMfeBundle", outfile: "dev-dist/mfe-research-intelligence.js" });
const previewContext = await context({ ...shared, entryPoints: ["preview/main.tsx"], format: "iife", globalName: "ResearchAppPreviewBundle", outfile: "dev-dist/research-preview.js" });

await Promise.all([moduleContext.watch(), previewContext.watch()]);
const served = await previewContext.serve({ servedir: ".", host: "0.0.0.0", port });
console.log("");
console.log("[research-app-mfe] local preview running");
console.log(`  URL: http://localhost:${served.port}/preview/`);
console.log("  Add ?view=projects, opportunities, signals, sources, reports, or settings to open a specific view.");
console.log("");

const shutdown = async () => {
  await Promise.all([moduleContext.dispose(), previewContext.dispose()]);
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
