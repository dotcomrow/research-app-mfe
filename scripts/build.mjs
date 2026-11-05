import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { build } from "esbuild";
import { asEsbuildDefines, readEnvironment } from "./env.mjs";

const packageVersion = () => JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8")).version || "0.0.0";
const gitCommit = () => {
  try {
    return execSync("git rev-parse --short=12 HEAD", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};

const mode = process.env.MFE_BUILD_MODE || process.env.NODE_ENV || "production";
const timestamp = new Date().toISOString();
const commit = (process.env.MFE_BUILD_COMMIT || process.env.GITHUB_SHA || gitCommit()).slice(0, 12);
const moduleVersion = process.env.MFE_MODULE_VERSION || packageVersion();
const compact = timestamp.replace(/[-:TZ.]/g, "").slice(0, 14);
const version = process.env.MFE_BUILD_VERSION || `${moduleVersion}+b${compact}${commit ? `.${commit}` : ""}`;

await build({
  entryPoints: ["src/index.ts"], bundle: true, platform: "browser", target: "es2020", format: "iife",
  globalName: "ResearchAppMfeBundle", outfile: "dist/mfe-research-intelligence.js", sourcemap: "external",
  minify: mode === "production", loader: { ".css": "text" },
  define: asEsbuildDefines(readEnvironment(mode), { moduleVersion, version, commit, timestamp, mode }),
});
