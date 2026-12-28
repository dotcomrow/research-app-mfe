import { assertValidModuleManifest, contractFailure } from "@dotcomrow/shell-contract";
import type { ContractResult, JsonObject, JsonValue, ModuleCommand, ModuleDefinitionV1, ModuleInstance, ModuleManifestV1, ShellRuntimeV1 } from "@dotcomrow/shell-contract";
import { buildEnv } from "./build-env";
import { MODULE_KEY, MODULE_VERSION } from "./constants";
import { contractModuleManifest } from "./manifest";
import { createResearchApiClient } from "./research-api";
import { mountResearchApp, type ResearchAppHandle, type ResearchAppOptions } from "./research-app";
import { RESEARCH_VIEW_QUERY, researchViewFromQuery } from "./research-navigation";
import type { ResearchNavigationStore } from "./research-navigation";
import { isResearchView } from "./research-navigation";
import type { ResearchView } from "./signal-app";
import type { ResearchWalkthroughProgress } from "./research-walkthrough";
import { GUIDED_SETUP_VERSION, type GuidedSetupProgress, type GuidedSetupStage } from "./guided-research-setup";
import { parseResearchPreferences, researchPreferencesJson } from "./research-preferences";
import { createScopedPreferences } from "./scoped-preferences";

function hasCapability(runtime: ShellRuntimeV1, name: string): boolean {
  return runtime.capabilities.some((capability) => capability.name === name && capability.available !== false);
}

function resolvedManifest(): ModuleManifestV1 {
  return {
    ...contractModuleManifest,
    identity: {
      ...contractModuleManifest.identity,
      version: buildEnv.moduleVersion || MODULE_VERSION,
      buildId: buildEnv.buildVersion || buildEnv.buildCommit || MODULE_VERSION,
    },
  };
}

function stringProp(props: JsonObject, key: string, fallback: string): string {
  const value = props[key];
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function parseWalkthroughProgress(value: unknown): ResearchWalkthroughProgress | null {
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value) as Partial<ResearchWalkthroughProgress>;
    if (typeof parsed.version !== "number" || typeof parsed.step !== "number") return null;
    if (typeof parsed.completed !== "boolean" || typeof parsed.dismissed !== "boolean") return null;
    return {
      version: parsed.version,
      step: parsed.step,
      completed: parsed.completed,
      dismissed: parsed.dismissed,
    };
  } catch {
    return null;
  }
}

const guidedSetupStages = new Set<GuidedSetupStage>(["workspace", "project", "task", "evidence", "review-evidence", "rule", "reevaluate", "finding", "review-finding", "question", "answer", "complete"]);

function parseGuidedSetupProgress(value: unknown): GuidedSetupProgress | null {
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value) as Partial<GuidedSetupProgress>;
    if (parsed.version !== GUIDED_SETUP_VERSION || typeof parsed.stage !== "string" || !guidedSetupStages.has(parsed.stage as GuidedSetupStage)) return null;
    if (typeof parsed.active !== "boolean" || typeof parsed.completed !== "boolean") return null;
    return parsed as GuidedSetupProgress;
  } catch {
    return null;
  }
}

function optionsFor(runtime: ShellRuntimeV1, props: JsonObject): ResearchAppOptions {
  const requestedView = stringProp(props, "initialView", "overview") as ResearchView;
  const requestedTheme = stringProp(props, "defaultTheme", "auto");
  const navigationStore: ResearchNavigationStore | undefined = hasCapability(runtime, "navigation") ? {
    readView() {
      return researchViewFromQuery(runtime.services.navigation.current().query);
    },
    async writeView(view, options) {
      const current = runtime.services.navigation.current();
      if (researchViewFromQuery(current.query) === view) return;
      const result = await runtime.services.navigation.navigate({
        ...current,
        query: {
          ...(current.query ?? {}),
          [RESEARCH_VIEW_QUERY]: view,
        },
      }, options);
      if (!result.ok) throw new Error(result.error.message);
    },
    subscribe(listener) {
      return runtime.services.navigation.subscribe((target) => listener(researchViewFromQuery(target.query)));
    },
  } : undefined;
  const navigationView = navigationStore?.readView();
  const storageAvailable = hasCapability(runtime, "storage");
  const preferenceStore = hasCapability(runtime, "preferences")
    ? createScopedPreferences(runtime.services.preferences, ["applications", "research"])
    : null;
  let preferenceWriteChain: Promise<unknown> = Promise.resolve();
  return {
    initialView: navigationView ?? (isResearchView(requestedView) ? requestedView : "overview"),
    defaultTheme: requestedTheme === "light" || requestedTheme === "dark" ? requestedTheme : "auto",
    userName: stringProp(props, "userName", "Chris Lyons"),
    workspaceName: stringProp(props, "workspaceName", "Research workspace"),
    signalHealth: props.signalHealth,
    api: hasCapability(runtime, "graphql") ? createResearchApiClient(runtime) : undefined,
    navigationStore,
    notifications: hasCapability(runtime, "notifications") ? runtime.services.notifications : undefined,
    selectionStore: storageAvailable || preferenceStore ? {
      async readWorkspaceId() {
        if (!storageAvailable) return null;
        const result = await runtime.services.storage.get<string>("research:selected-workspace");
        return result.ok && typeof result.value?.value === "string" ? result.value.value : null;
      },
      async writeWorkspaceId(value) {
        if (!storageAvailable) return;
        await runtime.services.storage.set("research:selected-workspace", value, { sensitivity: "private" });
      },
      async readProjectId() {
        if (!storageAvailable) return null;
        const result = await runtime.services.storage.get<string>("research:selected-project");
        return result.ok && typeof result.value?.value === "string" ? result.value.value : null;
      },
      async writeProjectId(value) {
        if (!storageAvailable) return;
        await runtime.services.storage.set("research:selected-project", value, { sensitivity: "private" });
      },
      async readWalkthroughProgress() {
        if (!storageAvailable) return null;
        const result = await runtime.services.storage.get<string>("research:walkthrough-progress");
        return result.ok ? parseWalkthroughProgress(result.value?.value) : null;
      },
      async writeWalkthroughProgress(value) {
        if (!storageAvailable) return;
        await runtime.services.storage.set("research:walkthrough-progress", JSON.stringify(value), { sensitivity: "private" });
      },
      async readGuidedSetupProgress() {
        if (!storageAvailable) return null;
        const result = await runtime.services.storage.get<string>("research:guided-setup-progress");
        return result.ok ? parseGuidedSetupProgress(result.value?.value) : null;
      },
      async writeGuidedSetupProgress(value) {
        if (!storageAvailable) return;
        await runtime.services.storage.set("research:guided-setup-progress", JSON.stringify(value), { sensitivity: "private" });
      },
      async readPreferences() {
        if (!preferenceStore) throw new Error("The shell preferences capability is unavailable.");
        const remote = await preferenceStore.read();
        if (remote) {
          const preferences = parseResearchPreferences(remote);
          if (!preferences) throw new Error("Unable to read Research preferences: the saved value is invalid.");
          return preferences;
        }
        if (!storageAvailable) return null;
        const legacy = await runtime.services.storage.get<string>("research:preferences");
        if (!legacy.ok) throw new Error(`Unable to read legacy Research preferences: ${legacy.error.message}`);
        const preferences = parseResearchPreferences(legacy.value?.value);
        if (!preferences) return null;
        await preferenceStore.write(researchPreferencesJson(preferences));
        const removed = await runtime.services.storage.delete("research:preferences");
        if (!removed.ok) runtime.services.telemetry.error(removed.error, {
          capability: "storage",
          action: "delete-migrated-research-preferences",
        });
        return preferences;
      },
      async writePreferences(value) {
        if (!preferenceStore) throw new Error("The shell preferences capability is unavailable.");
        const write = preferenceWriteChain
          .catch(() => undefined)
          .then(async () => {
            const reloaded = await preferenceStore.write(researchPreferencesJson(value));
            const preferences = parseResearchPreferences(reloaded);
            if (!preferences) throw new Error("Unable to reload Research preferences after saving.");
            return preferences;
          });
        preferenceWriteChain = write;
        return write;
      },
    } : undefined,
    onNotify: hasCapability(runtime, "toasts")
      ? (message) => {
          void runtime.services.toasts.show({
            tone: "info",
            subject: "Suncoast Signal",
            body: message,
            durationMs: 3600,
            dedupeKey: `research:${message}`,
          });
        }
      : undefined,
  };
}

function unsupported(command: ModuleCommand): ContractResult<JsonValue | void> {
  return contractFailure({ code: "INVALID_INPUT", message: `Unsupported research command: ${command.name}`, retryable: false });
}

export function createContractModuleDefinition(): ModuleDefinitionV1 {
  const manifest = resolvedManifest();
  assertValidModuleManifest(manifest);
  return {
    manifest,
    create({ runtime, props }): ModuleInstance {
      let currentProps = props;
      let host: HTMLElement | null = null;
      let mounted: ResearchAppHandle | null = null;
      let abortListener: (() => void) | null = null;

      const unmount = () => {
        if (abortListener) {
          runtime.signal.removeEventListener("abort", abortListener);
          abortListener = null;
        }
        mounted?.unmount();
        mounted = null;
        host = null;
      };

      const render = () => {
        if (!host) return;
        mounted?.unmount();
        mounted = mountResearchApp(host, optionsFor(runtime, currentProps));
      };

      return {
        mount({ element }) {
          unmount();
          host = element;
          runtime.services.navigation.setTitle("Suncoast Signal");
          render();
          abortListener = unmount;
          runtime.signal.addEventListener("abort", abortListener, { once: true });
        },
        update(nextProps) {
          currentProps = nextProps;
          render();
        },
        handleCommand(command) {
          return unsupported(command);
        },
        suspend() {
          host?.setAttribute("aria-hidden", "true");
        },
        resume() {
          host?.removeAttribute("aria-hidden");
        },
        health() {
          return {
            status: mounted ? "healthy" : "degraded",
            message: mounted ? "Research intelligence module is mounted." : "Research intelligence module is not mounted.",
            details: {
              moduleKey: MODULE_KEY,
              contract: "@dotcomrow/shell-contract",
              contractVersion: runtime.contract.version,
              migrationMode: "contract-only",
              dataMode: hasCapability(runtime, "graphql") ? "research-api" : "prototype-fixtures",
              researchGraphqlTarget: hasCapability(runtime, "graphql") ? "platform-graphql" : "unavailable",
              researchGraphqlTransport: hasCapability(runtime, "graphql") ? "shell-shared-websocket" : "unavailable",
              preferencesSource: "runtime.services.preferences:applications.research",
              preferencesAvailable: hasCapability(runtime, "preferences"),
              browserSubscriptionTransportOwner: "shell",
              styleBoundary: "shadow-dom",
            },
          };
        },
        unmount,
      };
    },
  };
}

export const contractModuleDefinition = createContractModuleDefinition();
export { MODULE_KEY, contractModuleManifest, mountResearchApp };
