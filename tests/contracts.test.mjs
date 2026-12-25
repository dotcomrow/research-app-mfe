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

test("research storage requires both application and tier membership", async () => {
  const [apiSource, liveAppSource, styles] = await Promise.all([
    readFile("src/research-api.ts", "utf8"),
    readFile("src/live-research-app.tsx", "utf8"),
    readFile("src/signal.css", "utf8"),
  ]);
  assert.match(apiSource, /getStorageEntitlement/);
  assert.match(liveAppSource, /entitlement\.entitlementStatus === "missing"/);
  const storageGate = liveAppSource.match(/<section className="entitlement-card"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(storageGate, /Add storage to continue/);
  assert.deepEqual([...storageGate.matchAll(/<strong>(\d+ GB)<\/strong>/g)].map(([, plan]) => plan), ["1 GB"]);
  assert.match(liveAppSource, /A 1 GB, 5 GB, or 10 GB subscription group/);
  assert.match(styles, /\.entitlement-gate/);
  assert.match(styles, /\.entitlement-plan/);
});

test("research views use shell-owned address-bar navigation", async () => {
  const [moduleSource, navigationSource, liveAppSource] = await Promise.all([
    readFile("src/index.ts", "utf8"),
    readFile("src/research-navigation.ts", "utf8"),
    readFile("src/live-research-app.tsx", "utf8"),
  ]);
  assert.match(moduleSource, /runtime\.services\.navigation\.navigate/);
  assert.match(moduleSource, /runtime\.services\.navigation\.subscribe/);
  assert.match(navigationSource, /RESEARCH_VIEW_QUERY\s*=\s*"view"/);
  assert.match(liveAppSource, /writeView\(nextView\)/);
  assert.doesNotMatch(liveAppSource, /window\.history/);
});

test("research loading, scrolling, version, and mobile navigation remain visible and contained", async () => {
  const [liveAppSource, modalSource, researchAppSource, scrollSupportSource, styles] = await Promise.all([
    readFile("src/live-research-app.tsx", "utf8"),
    readFile("src/modal-layer.tsx", "utf8"),
    readFile("src/research-app.tsx", "utf8"),
    readFile("src/scroll-support.ts", "utf8"),
    readFile("src/signal.css", "utf8"),
  ]);
  assert.match(liveAppSource, /className={`research-loading/);
  assert.match(liveAppSource, /aria-busy={loading}/);
  assert.match(liveAppSource, /Loading the saved answer/);
  assert.match(liveAppSource, /className="operation-status"/);
  assert.match(liveAppSource, /aria-busy={Boolean\(loadingQuestion\)}/);
  assert.match(liveAppSource, /sidebar-backdrop/);
  assert.match(liveAppSource, /aria-expanded={sidebarOpen}/);
  assert.match(liveAppSource, /onOverlayChange\?\.\(sidebarOpen \|\| modalOpen\)/);
  assert.match(liveAppSource, /<ModalLayer active={modalOpen}/);
  assert.match(
    liveAppSource,
    /function CleanupRuleDialog[\s\S]*?return <div className="modal-layer"[\s\S]*?aria-labelledby="storage-rule-title"/,
  );
  assert.match(liveAppSource, /scrollContainerFor\(appRoot\)/);
  assert.match(liveAppSource, /openOpportunity\(item\.id, true\)/);
  assert.match(liveAppSource, /targetKind: "observation"[\s\S]*?}, true\)/);
  assert.match(liveAppSource, /snapshot\.trigger\.focus\(\{ preventScroll: true \}\)/);
  assert.match(liveAppSource, /snapshot\.element\.scrollTop = snapshot\.top/);
  assert.match(modalSource, /element\.inert = true/);
  assert.match(modalSource, /addEventListener\("keydown", handleKeyDown, true\)/);
  assert.match(modalSource, /addEventListener\("focusin", handleFocusIn, true\)/);
  assert.match(modalSource, /addEventListener\("click", rememberTrigger, true\)/);
  assert.match(modalSource, /previousFocus\.focus\(\{ preventScroll: true \}\)/);
  assert.match(researchAppSource, /data-shell-overlay-active/);
  assert.match(researchAppSource, /data-suncoast-research-floating-layer/);
  assert.match(researchAppSource, /floatingHost\?\.remove\(\)/);
  assert.match(liveAppSource, /createPortal\(/);
  assert.match(liveAppSource, /installReliableWheelScrolling\(appRoot\)/);
  assert.match(liveAppSource, /Research MFE version/);
  assert.match(liveAppSource, /buildEnv\.moduleVersion \|\| buildEnv\.buildVersion \|\| buildEnv\.buildCommit/);
  assert.match(scrollSupportSource, /addEventListener\("wheel", handleWheel, \{ capture: true, passive: false \}\)/);
  assert.match(scrollSupportSource, /scroller\.scrollBy\(/);
  assert.match(styles, /\.signal-floating-root \.walkthrough-resume/);
  assert.match(styles, /max-height:\s*100dvh/);
  assert.match(styles, /overflow-y:\s*auto/);
  assert.match(styles, /env\(safe-area-inset-bottom\)/);
  assert.match(styles, /\.sidebar-backdrop\.open/);
  assert.match(styles, /\.opportunity-dialog \.evidence-quote p/);
  assert.match(styles, /\.operation-status/);
  assert.match(styles, /\.question-row-spinner/);
  assert.match(styles, /\.mfe-version/);
  assert.match(styles, /\.walkthrough-body \{[^}]*min-height:\s*0;[^}]*touch-action:\s*pan-y/);
});

test("the research guide is detailed, resumable, and stored by the shell", async () => {
  const [moduleSource, liveAppSource, walkthroughSource, guidedSetupSource, styles] = await Promise.all([
    readFile("src/index.ts", "utf8"),
    readFile("src/live-research-app.tsx", "utf8"),
    readFile("src/research-walkthrough.tsx", "utf8"),
    readFile("src/guided-research-setup.tsx", "utf8"),
    readFile("src/signal.css", "utf8"),
  ]);
  assert.match(moduleSource, /runtime\.services\.storage\.get<string>\("research:walkthrough-progress"\)/);
  assert.match(moduleSource, /runtime\.services\.storage\.set\("research:walkthrough-progress"/);
  assert.match(moduleSource, /runtime\.services\.storage\.get<string>\("research:guided-setup-progress"\)/);
  assert.match(moduleSource, /runtime\.services\.storage\.set\("research:guided-setup-progress"/);
  assert.doesNotMatch(`${moduleSource}\n${liveAppSource}\n${walkthroughSource}\n${guidedSetupSource}`, /localStorage|sessionStorage/);
  assert.match(liveAppSource, /Research guide/);
  assert.match(liveAppSource, /walkthrough-resume/);
  assert.match(walkthroughSource, /Configure the first collection task/);
  assert.match(walkthroughSource, /Configure the rules that promote findings/);
  assert.match(walkthroughSource, /Ask focused questions of the collected evidence/);
  assert.match(walkthroughSource, /Expand a result with a bounded investigation/);
  assert.match(walkthroughSource, /Turn a proven search into continuous scanning/);
  assert.match(walkthroughSource, /Run, refine, and expand until the signal is useful/);
  assert.match(walkthroughSource, /Start hands-on setup/);
  assert.match(walkthroughSource, /Skip for now/);
  assert.match(walkthroughSource, /className="walkthrough-body" tabIndex=\{0\}/);
  assert.match(guidedSetupSource, /className="walkthrough-body" tabIndex=\{0\}/);
  assert.match(guidedSetupSource, /createGuidedProjectName/);
  assert.match(guidedSetupSource, /globalThis\.crypto\.getRandomValues/);
  assert.match(guidedSetupSource, /unique repository-style project name/);
  assert.match(guidedSetupSource, /Guided opportunity trigger/);
  assert.match(guidedSetupSource, /anything available evidence conditions|available evidence conditions/);
  assert.match(guidedSetupSource, /GuidedSetupDialog/);
  assert.match(guidedSetupSource, /Continue and show me where/);
  assert.match(guidedSetupSource, /Hide guide/);
  assert.match(liveAppSource, /acknowledgedStage !== guidedSetup\.stage/);
  assert.match(liveAppSource, /actionStartedStage === guidedSetup\.stage/);
  assert.match(guidedSetupSource, /Continue after review/);
  assert.match(liveAppSource, /walkthroughProgress\.dismissed/);
  assert.match(liveAppSource, /data-guided-stage/);
  assert.match(liveAppSource, /stage !== "evidence"/);
  assert.match(liveAppSource, /stage !== "finding"/);
  assert.match(liveAppSource, /stage !== "answer"/);
  assert.match(liveAppSource, /api\.listObservations/);
  assert.match(liveAppSource, /Existing guided task verified and resumed/);
  assert.match(liveAppSource, /workspaceOptionLabel\(workspace, workspaces\)/);
  assert.match(liveAppSource, /created \$\{formatTime\(workspace\.created_at\)\}/);
  assert.match(liveAppSource, /available\.find\(\(item\) => item\.id === storedWorkspace\)[\s\S]*available\.find\(\(item\) => item\.id === nextGuidedSetup\.workspaceId\)/);
  assert.match(liveAppSource, /Existing workspace selected for guided setup/);
  assert.match(liveAppSource, /created\.query\.name !== `\$\{input\.name\} query`/);
  assert.match(liveAppSource, /artifacts_updated > 0/);
  assert.match(liveAppSource, /Boolean\(item\.summary_text\?\.trim\(\)\)/);
  assert.doesNotMatch(liveAppSource, /item\.analysis_result/);
  assert.match(liveAppSource, /complaint observation/);
  assert.match(liveAppSource, /feature-request observation/);
  assert.match(liveAppSource, /api\.getOpportunity/);
  assert.match(liveAppSource, /detail\.evidence\.length === 0/);
  assert.match(liveAppSource, /result\.artifactsQueued < 1/);
  assert.match(liveAppSource, /answer\.citations\.length === 0/);
  assert.match(styles, /\.guided-setup-panel/);
  assert.match(styles, /guided-target-pulse/);
  assert.match(styles, /\.walkthrough-dialog\.research-dialog\.modal-open/);
  assert.match(styles, /height:\s*100dvh/);
  assert.match(styles, /opportunity-score\s*\{[^}]*flex:\s*0 0 64px/);
  assert.match(styles, /frontier-pagination\s*\{/);
  assert.doesNotMatch(styles, /frontier-list\s*\{[^}]*overflow-y:\s*auto/);
  assert.match(liveAppSource, /Showing \{formatCount\(first\)\}/);
  assert.match(liveAppSource, /onPage\(offset \+ limit\)/);
});

test("research preferences persist guide visibility and readable font sizes", async () => {
  const [moduleSource, scopedSource, navigationSource, preferencesSource, liveAppSource, signalAppSource, styles] = await Promise.all([
    readFile("src/index.ts", "utf8"),
    readFile("src/scoped-preferences.ts", "utf8"),
    readFile("src/research-navigation.ts", "utf8"),
    readFile("src/research-preferences.ts", "utf8"),
    readFile("src/live-research-app.tsx", "utf8"),
    readFile("src/signal-app.tsx", "utf8"),
    readFile("src/signal.css", "utf8"),
  ]);
  assert.match(moduleSource, /runtime\.services\.storage\.get<string>\("research:preferences"\)/);
  assert.doesNotMatch(moduleSource, /runtime\.services\.storage\.set\("research:preferences"/);
  assert.match(moduleSource, /runtime\.services\.preferences/);
  assert.match(moduleSource, /\["applications", "research"\]/);
  assert.match(scopedSource, /service\.set\(path, value\)/);
  assert.match(scopedSource, /service\.create\(initialDocument\(scope, value\)\)/);
  assert.match(scopedSource, /Unable to save preferences/);
  assert.match(moduleSource, /the saved value is invalid/);
  assert.match(navigationSource, /"settings"/);
  assert.match(preferencesSource, /USER_PREFERENCES_OPEN_EVENT\s*=\s*"suncoast:user-preferences:open"/);
  assert.match(preferencesSource, /guidedSetupEnabled:\s*boolean/);
  assert.match(preferencesSource, /interfaceFontSize:\s*ResearchFontSize/);
  assert.match(preferencesSource, /contentFontSize:\s*ResearchFontSize/);
  assert.match(preferencesSource, /dialogFontSize:\s*ResearchFontSize/);
  assert.match(liveAppSource, /The guide is permanently dismissed/);
  assert.match(liveAppSource, /addEventListener\(USER_PREFERENCES_OPEN_EVENT, openPreferences\)/);
  assert.match(signalAppSource, /addEventListener\(USER_PREFERENCES_OPEN_EVENT, openPreferences\)/);
  assert.doesNotMatch(liveAppSource, /\["settings",\s*"Preferences",/);
  assert.doesNotMatch(signalAppSource, /\["settings",\s*"Preferences",/);
  assert.match(liveAppSource, /data-interface-font-size={researchPreferences\.interfaceFontSize}/);
  assert.match(liveAppSource, /data-content-font-size={researchPreferences\.contentFontSize}/);
  assert.match(liveAppSource, /data-dialog-font-size={researchPreferences\.dialogFontSize}/);
  assert.doesNotMatch(liveAppSource, /readPreferences\?\.\(\)\.catch\(\(\) => null\)/);
  assert.match(liveAppSource, /defaultResearchPreferences, guidedSetupEnabled: false/);
  assert.match(styles, /data-interface-font-size="extra-large"/);
  assert.match(styles, /\.button\.compact\s*\{/);
  assert.match(styles, /data-interface-font-size="extra-large"[^\n]*\.text-link/);
  assert.match(liveAppSource, /className="button compact subtle"/);
  assert.match(liveAppSource, /onEdit\(rule\)}>Edit<\/button>/);
  assert.match(liveAppSource, /className="button compact danger"/);
  assert.match(liveAppSource, /onDelete\(rule\)}>Delete<\/button>/);
  assert.match(styles, /data-content-font-size="extra-large"/);
  assert.match(styles, /data-dialog-font-size="extra-large"/);
  assert.doesNotMatch(`${moduleSource}\n${preferencesSource}\n${liveAppSource}`, /localStorage|sessionStorage/);
});

test("collection tasks can be edited and safely deleted without removing artifacts", async () => {
  const [liveAppSource, apiSource, previewSource, styles] = await Promise.all([
    readFile("src/live-research-app.tsx", "utf8"),
    readFile("src/research-api.ts", "utf8"),
    readFile("preview/live-api.ts", "utf8"),
    readFile("src/signal.css", "utf8"),
  ]);
  assert.match(apiSource, /"deleteResearchTask"/);
  assert.match(liveAppSource, /function TaskEditorDialog/);
  assert.match(liveAppSource, /function TaskDeletionDialog/);
  assert.match(liveAppSource, /Collected artifacts and their evidence remain available/);
  assert.match(liveAppSource, /source_type_key === "public-web"/);
  assert.match(liveAppSource, /SEARCH QUERY/);
  assert.match(previewSource, /deleteTask:/);
  assert.match(styles, /\.task-actions\s*\{/);
});

test("project deletion makes the exact-name confirmation clear and copyable", async () => {
  const [liveAppSource, styles] = await Promise.all([
    readFile("src/live-research-app.tsx", "utf8"),
    readFile("src/signal.css", "utf8"),
  ]);
  assert.match(liveAppSource, /navigator\.clipboard\.writeText\(project\.name\)/);
  assert.match(liveAppSource, /Copy name/);
  assert.match(liveAppSource, /confirmation === project\.name/);
  assert.match(liveAppSource, /disabled={!confirmed \|\| busy}/);
  assert.match(liveAppSource, /Project name matches\. Permanent deletion is enabled\./);
  assert.match(styles, /\.button\.deletion-confirm-button\.ready:not\(:disabled\)/);
  assert.match(styles, /\.deletion-confirmation-input\.matched/);
});

test("public API tasks expose flexible requests, mapping, pagination, and Vault-backed authentication", async () => {
  const liveAppSource = await readFile("src/live-research-app.tsx", "utf8");
  assert.match(liveAppSource, /<option value="rest">REST<\/option>/);
  assert.match(liveAppSource, /GraphQL/);
  assert.match(liveAppSource, /RESPONSE JSON SCHEMA/);
  assert.match(liveAppSource, /Page number/);
  assert.match(liveAppSource, /OAuth 2 client credentials/);
  assert.match(liveAppSource, /secret\/research-api-/);
  assert.match(liveAppSource, /sensitive\. Store its value in Vault/);
});

test("tasks support XML, text, authenticated websites, video transcripts, and OpenWebUI extraction", async () => {
  const [liveAppSource, styles] = await Promise.all([
    readFile("src/live-research-app.tsx", "utf8"),
    readFile("src/signal.css", "utf8"),
  ]);
  assert.match(liveAppSource, /Plain text \/ unstructured/);
  assert.match(liveAppSource, /XML elements and attributes become a normalized object/);
  assert.match(liveAppSource, /Website requests/);
  assert.match(liveAppSource, /Video and transcript/);
  assert.match(liveAppSource, /OpenWebUI speech-to-text/);
  assert.match(liveAppSource, /Send each collected result to OpenWebUI/);
  assert.match(liveAppSource, /Downstream processing uses this result/);
  assert.match(liveAppSource, /investigations started from this evidence use the processed result/);
  assert.match(await readFile("src/task-extraction.ts", "utf8"), /output_format/);
  assert.match(liveAppSource, /research-source/);
  assert.match(styles, /\.modal-layer:has\(\.task-dialog\) \{ place-items: start center; \}/);
  assert.match(styles, /\.task-dialog\.research-dialog\.modal-open \{[^}]*max-height: none;[^}]*overflow: visible/);
  assert.match(styles, /\.task-dialog \.form-actions \{[^}]*position: static/);
  assert.doesNotMatch(styles, /\.task-dialog \.form-body \{[^}]*overflow-y: auto/);
  assert.match(styles, /\.form-body \{ padding: 18px 20px 26px; \}/);
  assert.match(styles, /\.task-dialog \.form-body > \.checkbox-row \{ margin: 0 0 18px; \}/);
  assert.match(styles, /\.task-dialog \.form-actions \{[^}]*padding: 18px 0 4px/);
  assert.match(styles, /\.ai-prompt-input \{ min-height: 84px !important; \}/);
});
