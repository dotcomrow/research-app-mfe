declare const __MFE_MODULE_VERSION__: string;
declare const __MFE_BUILD_VERSION__: string;
declare const __MFE_BUILD_COMMIT__: string;
declare const __MFE_BUILD_TIMESTAMP__: string;
declare const __MFE_BUILD_MODE__: string;

function clean(value: string | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

export const buildEnv = {
  moduleVersion: clean(__MFE_MODULE_VERSION__),
  buildVersion: clean(__MFE_BUILD_VERSION__),
  buildCommit: clean(__MFE_BUILD_COMMIT__),
  buildTimestamp: clean(__MFE_BUILD_TIMESTAMP__),
  buildMode: clean(__MFE_BUILD_MODE__),
};
