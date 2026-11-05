import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

export function readEnvironment(mode = "production") {
  const loaded = {};
  for (const name of [`.env.${mode}.local`, `.env.${mode}`, ".env.local", ".env"]) {
    const fullPath = path.join(process.cwd(), name);
    if (fs.existsSync(fullPath)) Object.assign(loaded, dotenv.parse(fs.readFileSync(fullPath)));
  }
  return { MFE_PREVIEW_PORT: process.env.MFE_PREVIEW_PORT ?? loaded.MFE_PREVIEW_PORT ?? "4174" };
}

export function asEsbuildDefines(_env, buildMeta = {}) {
  const stringMeta = (key) => typeof buildMeta[key] === "string" ? buildMeta[key].trim() : "";
  return {
    __MFE_MODULE_VERSION__: JSON.stringify(stringMeta("moduleVersion")),
    __MFE_BUILD_VERSION__: JSON.stringify(stringMeta("version")),
    __MFE_BUILD_COMMIT__: JSON.stringify(stringMeta("commit")),
    __MFE_BUILD_TIMESTAMP__: JSON.stringify(stringMeta("timestamp")),
    __MFE_BUILD_MODE__: JSON.stringify(stringMeta("mode")),
  };
}
