import { SignalFeedback } from "./signal-feedback";
import { SignalHealthPanel } from "./signal-health";
import { ResultActions } from "./result-actions";
import {
  aiExtractionFromDefinition,
  defaultAiExtractionForm,
  isAppleReview,
  parseJsonObject,
  taskQueryDefinition,
  type AiExtractionFormState,
} from "./task-extraction";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import type { JsonObject, NotificationService } from "@dotcomrow/shell-contract";
import type {
  Artifact,
  CollectionRun,
  Concept,
  DiscoveryFrontierEntry,
  DiscoveryFrontierSummary,
  Investigation,
  InvestigationRecipe,
  Observation,
  Opportunity,
  Pagination,
  Project,
  ProjectDeletionImpact,
  ProjectPolicyRule,
  QuestionResult,
  QuestionSummary,
  ResearchApiClient,
  ResearchProgram,
  ResearchTask,
  SourceType,
  StorageCleanupPreview,
  StorageCleanupRule,
  StorageEntitlement,
  StorageUsage,
  Workspace,
} from "./research-api";
import type { ResearchNavigationStore } from "./research-navigation";
import {
  defaultGuidedSetupProgress,
  createGuidedProjectName,
  GUIDED_PROGRAM,
  GUIDED_PROJECT,
  GUIDED_QUESTION,
  GUIDED_RULE,
  GUIDED_SETUP_VERSION,
  GUIDED_TASK,
  GuidedFormHint,
  GuidedSetupDialog,
  GuidedSetupPanel,
  type GuidedSetupProgress,
  type GuidedSetupStage,
} from "./guided-research-setup";
import {
  RESEARCH_WALKTHROUGH_STEP_COUNT,
  RESEARCH_WALKTHROUGH_VERSION,
  ResearchWalkthrough,
  type ResearchWalkthroughProgress,
} from "./research-walkthrough";
import { ModalLayer } from "./modal-layer";
import { buildEnv } from "./build-env";
import {
  defaultResearchPreferences,
  USER_PREFERENCES_OPEN_EVENT,
  type ResearchFontSize,
  type ResearchPreferences,
} from "./research-preferences";
import { Icon, type IconName, type ResearchView, type ThemeMode, useShellDarkMode } from "./signal-app";
import { formatStorageBytes, storagePercent, storageTone } from "./storage-usage";
import { installReliableWheelScrolling } from "./scroll-support";

export type ResearchSelectionStore = {
  readWorkspaceId(): Promise<string | null>;
  writeWorkspaceId(value: string): Promise<void>;
  readProjectId(): Promise<string | null>;
  writeProjectId(value: string): Promise<void>;
  readWalkthroughProgress?(): Promise<ResearchWalkthroughProgress | null>;
  writeWalkthroughProgress?(value: ResearchWalkthroughProgress): Promise<void>;
  readGuidedSetupProgress?(): Promise<GuidedSetupProgress | null>;
  writeGuidedSetupProgress?(value: GuidedSetupProgress): Promise<void>;
  readPreferences?(): Promise<ResearchPreferences | null>;
  writePreferences?(value: ResearchPreferences): Promise<ResearchPreferences>;
};

type LiveResearchAppProps = {
  notifications?: NotificationService;
  api: ResearchApiClient;
  selectionStore?: ResearchSelectionStore;
  navigationStore?: ResearchNavigationStore;
  initialView?: ResearchView;
  defaultTheme?: ThemeMode;
  userName?: string;
  workspaceName?: string;
  signalHealth?: unknown;
  onNotify?: (message: string) => void;
  onOverlayChange?: (active: boolean) => void;
  floatingLayer?: Element;
};

type LiveState = {
  tasks: ResearchTask[];
  runs: CollectionRun[];
  artifacts: Artifact[];
  concepts: Concept[];
  observations: Observation[];
  opportunities: Opportunity[];
  questions: QuestionSummary[];
  investigations: Investigation[];
  programs: ResearchProgram[];
  policyRules: ProjectPolicyRule[];
};

const emptyLiveState: LiveState = {
  tasks: [], runs: [], artifacts: [], concepts: [], observations: [], opportunities: [], questions: [], investigations: [], programs: [], policyRules: [],
};

const emptyPagination: Pagination = { limit: 20, offset: 0, hasMore: false };

const defaultWalkthroughProgress: ResearchWalkthroughProgress = {
  version: RESEARCH_WALKTHROUGH_VERSION,
  step: 0,
  completed: false,
  dismissed: false,
};

type InvestigationSeed = {
  targetKind: "entity" | "finding" | "observation" | "artifact" | "topic";
  targetId?: string;
  targetName?: string;
  targetUri?: string;
  parentInvestigationId?: string;
};

type PendingQuestion = {
  transport?: "kafka";
  questionId: string;
  questionText: string;
  workspaceId: string;
  projectId: string;
};

type ScrollReturnState = {
  element: HTMLElement;
  left: number;
  top: number;
  trigger: HTMLElement | null;
  view: Window | null;
  windowX: number;
  windowY: number;
};

function scrollContainerFor(element: HTMLElement): HTMLElement {
  const view = element.ownerDocument.defaultView;
  let current: HTMLElement | null = element;
  while (current) {
    const overflowY = view?.getComputedStyle(current).overflowY ?? "";
    if (/auto|scroll|overlay/.test(overflowY) && current.scrollHeight > current.clientHeight) return current;
    current = current.parentElement;
  }
  return (element.ownerDocument.scrollingElement as HTMLElement | null) ?? element.ownerDocument.documentElement;
}

type TaskFormInput = {
  name: string;
  sourceTypeKey: string;
  value: string;
  scheduleType: string;
  scheduleExpression: string;
  runNow: boolean;
  credentialRef?: string | null;
  configuration: JsonObject;
  queryText: string;
  queryDefinition: JsonObject;
};

type PublicApiFormState = {
  endpoint: string;
  protocol: "rest" | "graphql";
  responseFormat: "auto" | "json" | "xml" | "text";
  method: "GET" | "POST" | "PUT" | "PATCH";
  authType: "none" | "bearer" | "api-key" | "basic" | "oauth2-client-credentials";
  credentialRef: string;
  apiKeyName: string;
  apiKeyLocation: "header" | "query";
  basicUsername: string;
  oauthTokenUrl: string;
  oauthClientId: string;
  oauthScopes: string;
  oauthAudience: string;
  headers: string;
  queryParameters: string;
  requestBody: string;
  graphQlQuery: string;
  variables: string;
  recordsPath: string;
  idPath: string;
  titlePath: string;
  urlPath: string;
  contentPath: string;
  publishedAtPath: string;
  responseSchema: string;
  paginationType: "none" | "page" | "offset" | "cursor";
  pageParameter: string;
  pageSizeParameter: string;
  cursorParameter: string;
  nextCursorPath: string;
  pageSize: string;
  maxPages: string;
  delayMs: string;
};

const defaultPublicApiForm: PublicApiFormState = {
  endpoint: "", protocol: "rest", responseFormat: "auto", method: "GET", authType: "none", credentialRef: "",
  apiKeyName: "X-API-Key", apiKeyLocation: "header", basicUsername: "", oauthTokenUrl: "", oauthClientId: "", oauthScopes: "", oauthAudience: "", headers: "{}", queryParameters: "{}",
  requestBody: "{}", graphQlQuery: "", variables: "{}", recordsPath: "", idPath: "id", titlePath: "title",
  urlPath: "url", contentPath: "", publishedAtPath: "", responseSchema: "", paginationType: "none",
  pageParameter: "page", pageSizeParameter: "limit", cursorParameter: "cursor", nextCursorPath: "next_cursor",
  pageSize: "50", maxPages: "1", delayMs: "0",
};

function publicApiPayload(form: PublicApiFormState): { credentialRef: string | null; configuration: JsonObject; queryText: string; queryDefinition: JsonObject } {
  const endpoint = form.endpoint.trim();
  const url = new URL(endpoint);
  if (!(url.protocol === "https:" || url.protocol === "http:")) throw new Error("The API endpoint must use HTTP or HTTPS.");
  const headers = parseJsonObject(form.headers, "Headers");
  const forbiddenHeader = Object.keys(headers).find((key) => ["authorization", "proxy-authorization", "cookie", "set-cookie", "x-api-key"].includes(key.toLowerCase()));
  if (forbiddenHeader) throw new Error(`${forbiddenHeader} is sensitive. Store its value in Vault and configure Authentication instead.`);
  const queryParameters = parseJsonObject(form.queryParameters, "Query parameters");
  const requestBody = form.protocol === "rest" && form.method !== "GET" ? parseJsonObject(form.requestBody, "Request body") : {};
  const variables = form.protocol === "graphql" ? parseJsonObject(form.variables, "GraphQL variables") : {};
  const responseSchema = form.responseSchema.trim() ? parseJsonObject(form.responseSchema, "Response schema") : {};
  const credentialRef = form.authType === "none" ? null : form.credentialRef.trim();
  if (credentialRef && !/^secret\/(?:research-api|research-source)-[A-Za-z0-9_-]+$/.test(credentialRef)) throw new Error("Credential references must use a flat secret/research-api-<name> or secret/research-source-<name> path whose only key is value.");
  if (form.authType !== "none" && !credentialRef) throw new Error("Authentication requires a Vault credential reference.");
  if (form.authType === "api-key" && !form.apiKeyName.trim()) throw new Error("API key authentication requires a header or query-parameter name.");
  if (form.authType === "basic" && !form.basicUsername.trim()) throw new Error("Basic authentication requires a username; its password comes from Vault.");
  if (form.authType === "oauth2-client-credentials" && (!form.oauthTokenUrl.trim() || !form.oauthClientId.trim())) throw new Error("OAuth 2 client credentials require a token URL and client ID; the client secret comes from Vault.");
  if (form.protocol === "graphql" && !form.graphQlQuery.trim()) throw new Error("GraphQL requests require a query or mutation.");
  if (form.protocol === "graphql" && !["auto", "json"].includes(form.responseFormat)) throw new Error("GraphQL responses must use JSON.");
  const pageSize = Math.min(500, Math.max(1, Number(form.pageSize) || 50));
  const maxPages = Math.min(20, Math.max(1, Number(form.maxPages) || 1));
  const delayMs = Math.min(10000, Math.max(0, Number(form.delayMs) || 0));
  return {
    credentialRef,
    configuration: {
      endpoint,
      protocol: form.protocol,
      response_format: form.protocol === "graphql" ? "json" : form.responseFormat,
      method: form.protocol === "graphql" ? "POST" : form.method,
      headers,
      query_parameters: queryParameters,
      auth: { type: form.authType, api_key_name: form.apiKeyName.trim(), api_key_location: form.apiKeyLocation, username: form.basicUsername.trim(), token_url: form.oauthTokenUrl.trim(), client_id: form.oauthClientId.trim(), scopes: form.oauthScopes.trim(), audience: form.oauthAudience.trim() },
      pagination: { type: form.paginationType, page_parameter: form.pageParameter.trim(), page_size_parameter: form.pageSizeParameter.trim(), cursor_parameter: form.cursorParameter.trim(), next_cursor_path: form.nextCursorPath.trim(), page_size: pageSize, max_pages: maxPages },
      rate_limit: { delay_ms: delayMs },
    },
    queryText: endpoint,
    queryDefinition: {
      request_body: requestBody,
      graphql_query: form.graphQlQuery.trim(),
      variables,
      response: { records_path: form.recordsPath.trim(), id_path: form.idPath.trim(), title_path: form.titlePath.trim(), url_path: form.urlPath.trim(), content_path: form.contentPath.trim(), published_at_path: form.publishedAtPath.trim() },
      response_schema: responseSchema,
    },
  };
}

function publicApiFormFromTask(task: ResearchTask): PublicApiFormState {
  const configuration = task.connection_configuration && typeof task.connection_configuration === "object" && !Array.isArray(task.connection_configuration) ? task.connection_configuration as Record<string, unknown> : {};
  const definition = task.query_definition && typeof task.query_definition === "object" && !Array.isArray(task.query_definition) ? task.query_definition as Record<string, unknown> : {};
  const auth = configuration.auth && typeof configuration.auth === "object" && !Array.isArray(configuration.auth) ? configuration.auth as Record<string, unknown> : {};
  const pagination = configuration.pagination && typeof configuration.pagination === "object" && !Array.isArray(configuration.pagination) ? configuration.pagination as Record<string, unknown> : {};
  const rateLimit = configuration.rate_limit && typeof configuration.rate_limit === "object" && !Array.isArray(configuration.rate_limit) ? configuration.rate_limit as Record<string, unknown> : {};
  const response = definition.response && typeof definition.response === "object" && !Array.isArray(definition.response) ? definition.response as Record<string, unknown> : {};
  const json = (value: unknown, fallback = "{}") => value && typeof value === "object" && !Array.isArray(value) && Object.keys(value as Record<string, unknown>).length > 0 ? JSON.stringify(value, null, 2) : fallback;
  return {
    ...defaultPublicApiForm,
    endpoint: String(configuration.endpoint ?? task.query_text ?? ""),
    protocol: configuration.protocol === "graphql" ? "graphql" : "rest",
    responseFormat: ["json", "xml", "text"].includes(String(configuration.response_format)) ? String(configuration.response_format) as "json" | "xml" | "text" : "auto",
    method: ["POST", "PUT", "PATCH"].includes(String(configuration.method)) ? String(configuration.method) as "POST" | "PUT" | "PATCH" : "GET",
    authType: ["bearer", "api-key", "basic", "oauth2-client-credentials"].includes(String(auth.type)) ? String(auth.type) as "bearer" | "api-key" | "basic" | "oauth2-client-credentials" : "none",
    credentialRef: task.credential_ref ?? "",
    apiKeyName: String(auth.api_key_name ?? defaultPublicApiForm.apiKeyName),
    apiKeyLocation: auth.api_key_location === "query" ? "query" : "header",
    basicUsername: String(auth.username ?? ""),
    oauthTokenUrl: String(auth.token_url ?? ""),
    oauthClientId: String(auth.client_id ?? ""),
    oauthScopes: String(auth.scopes ?? ""),
    oauthAudience: String(auth.audience ?? ""),
    headers: json(configuration.headers),
    queryParameters: json(configuration.query_parameters),
    requestBody: json(definition.request_body),
    graphQlQuery: String(definition.graphql_query ?? ""),
    variables: json(definition.variables),
    recordsPath: String(response.records_path ?? ""),
    idPath: String(response.id_path ?? "id"),
    titlePath: String(response.title_path ?? "title"),
    urlPath: String(response.url_path ?? "url"),
    contentPath: String(response.content_path ?? ""),
    publishedAtPath: String(response.published_at_path ?? ""),
    responseSchema: json(definition.response_schema, ""),
    paginationType: ["page", "offset", "cursor"].includes(String(pagination.type)) ? String(pagination.type) as "page" | "offset" | "cursor" : "none",
    pageParameter: String(pagination.page_parameter ?? "page"), pageSizeParameter: String(pagination.page_size_parameter ?? "limit"),
    cursorParameter: String(pagination.cursor_parameter ?? "cursor"), nextCursorPath: String(pagination.next_cursor_path ?? "next_cursor"),
    pageSize: String(pagination.page_size ?? 50), maxPages: String(pagination.max_pages ?? 1), delayMs: String(rateLimit.delay_ms ?? 0),
  };
}

type AuthFormState = Pick<PublicApiFormState, "authType" | "credentialRef" | "apiKeyName" | "apiKeyLocation" | "basicUsername" | "oauthTokenUrl" | "oauthClientId" | "oauthScopes" | "oauthAudience">;
const defaultAuthForm: AuthFormState = { authType: "none", credentialRef: "", apiKeyName: "X-API-Key", apiKeyLocation: "header", basicUsername: "", oauthTokenUrl: "", oauthClientId: "", oauthScopes: "", oauthAudience: "" };

function authPayload(form: AuthFormState): { credentialRef: string | null; auth: JsonObject } {
  const credentialRef = form.authType === "none" ? null : form.credentialRef.trim();
  if (credentialRef && !/^secret\/(?:research-api|research-source)-[A-Za-z0-9_-]+$/.test(credentialRef)) throw new Error("Credential references must use a flat secret/research-api-<name> or secret/research-source-<name> path whose only key is value.");
  if (form.authType !== "none" && !credentialRef) throw new Error("Authentication requires a Vault credential reference.");
  if (form.authType === "api-key" && !form.apiKeyName.trim()) throw new Error("API key authentication requires a header or query-parameter name.");
  if (form.authType === "basic" && !form.basicUsername.trim()) throw new Error("Basic authentication requires a username.");
  if (form.authType === "oauth2-client-credentials" && (!form.oauthTokenUrl.trim() || !form.oauthClientId.trim())) throw new Error("OAuth 2 client credentials require a token URL and client ID.");
  return { credentialRef, auth: { type: form.authType, api_key_name: form.apiKeyName.trim(), api_key_location: form.apiKeyLocation, username: form.basicUsername.trim(), token_url: form.oauthTokenUrl.trim(), client_id: form.oauthClientId.trim(), scopes: form.oauthScopes.trim(), audience: form.oauthAudience.trim() } };
}

function authFromTask(task: ResearchTask): AuthFormState {
  const configuration = task.connection_configuration && typeof task.connection_configuration === "object" && !Array.isArray(task.connection_configuration) ? task.connection_configuration as Record<string, unknown> : {};
  const auth = configuration.auth && typeof configuration.auth === "object" && !Array.isArray(configuration.auth) ? configuration.auth as Record<string, unknown> : {};
  return { ...defaultAuthForm, authType: ["bearer", "api-key", "basic", "oauth2-client-credentials"].includes(String(auth.type)) ? String(auth.type) as AuthFormState["authType"] : "none", credentialRef: task.credential_ref ?? "", apiKeyName: String(auth.api_key_name ?? "X-API-Key"), apiKeyLocation: auth.api_key_location === "query" ? "query" : "header", basicUsername: String(auth.username ?? ""), oauthTokenUrl: String(auth.token_url ?? ""), oauthClientId: String(auth.client_id ?? ""), oauthScopes: String(auth.scopes ?? ""), oauthAudience: String(auth.audience ?? "") };
}

type WebsiteFormState = { urls: string; headers: string; auth: AuthFormState };
const defaultWebsiteForm: WebsiteFormState = { urls: "", headers: "{}", auth: defaultAuthForm };

type VideoFormState = { videoUrl: string; title: string; transcriptMode: "provided" | "transcript-url" | "transcription-api" | "openwebui"; transcript: string; transcriptUrl: string; transcriptEndpoint: string; transcriptResponseFormat: "auto" | "json" | "xml" | "text"; transcriptTextPath: string; language: string; headers: string; auth: AuthFormState };
const defaultVideoForm: VideoFormState = { videoUrl: "", title: "", transcriptMode: "provided", transcript: "", transcriptUrl: "", transcriptEndpoint: "", transcriptResponseFormat: "auto", transcriptTextPath: "text", language: "", headers: "{}", auth: defaultAuthForm };

type PreferenceLoadResult =
  | { ok: true; value: ResearchPreferences | null }
  | { ok: false; error: unknown };

const navigation: Array<[ResearchView, string, IconName]> = [
  ["overview", "Overview", "overview"],
  ["projects", "Research projects", "folder"],
  ["sources", "Collection tasks", "network"],
  ["programs", "Continuous scanning", "pulse"],
  ["investigations", "Investigations", "search"],
  ["signals", "Evidence & signals", "pulse"],
  ["opportunities", "Findings", "spark"],
  ["reports", "Research answers", "report"],
  ["preferences", "Rules & tuning", "more"],
  ["result-actions", "Workflows", "spark"],
  ["feedback", "Send feedback", "report"],
];

const viewLabels: Record<ResearchView, string> = {
  overview: "Overview",
  opportunities: "Findings",
  signals: "Evidence & signals",
  projects: "Research projects",
  sources: "Collection tasks",
  programs: "Continuous scanning",
  investigations: "Investigations",
  reports: "Research answers",
  preferences: "Rules & tuning",
  storage: "Storage",
  settings: "Preferences",
  "result-actions": "Workflows",
  feedback: "Send feedback",
  status: "Status",
};

function toKey(value: string): string {
  const normalized = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return (normalized || "research").slice(0, 48);
}

function numeric(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function sameJson(left: unknown, right: unknown): boolean {
  const canonical = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonical(item)]));
    return value;
  };
  return JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
}

function formatCount(value: number | string | null | undefined): string {
  return new Intl.NumberFormat(undefined, { notation: numeric(value) >= 10_000 ? "compact" : "standard" }).format(numeric(value));
}

function formatTime(value: string | null | undefined): string {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "Unknown";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

function workspaceOptionLabel(workspace: Workspace, workspaces: Workspace[]): string {
  const duplicateName = workspaces.some((candidate) => candidate.id !== workspace.id && candidate.name.trim().toLowerCase() === workspace.name.trim().toLowerCase());
  return duplicateName ? `${workspace.name} · created ${formatTime(workspace.created_at)}` : workspace.name;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "The research service could not complete the request.";
}

function isPendingQuestionStatus(status: string): boolean {
  return ["queued", "running", "retrieving", "answering", "processing"].includes(status.toLowerCase());
}

function PageHead({ kicker, title, description, action }: { kicker: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-head"><div><div className="section-kicker">{kicker}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function Status({ value }: { value: string | null | undefined }) {
  const normalized = value || "not-run";
  const live = ["active", "succeeded", "answered", "ready", "configured"].includes(normalized);
  const warning = ["queued", "running", "retrieving", "answering", "degraded"].includes(normalized);
  return <span className={`status ${live ? "live" : ""} ${warning ? "warning" : ""}`}><u/>{normalized.replace(/-/g, " ")}</span>;
}

function ResearchLoading({ initial }: { initial: boolean }) {
  return <div className={`research-loading ${initial ? "initial" : "compact"}`} role="status" aria-live="polite">
    <span className="research-loading-spinner" aria-hidden="true"/>
    <span><strong>{initial ? "Loading your research workspace" : "Updating research data"}</strong><small>{initial ? "Preparing the overview, recent collections, and evidence." : "Current results remain available while the latest data loads."}</small></span>
  </div>;
}

function OperationStatus({ message }: { message: string }) {
  return <div className="operation-status" role="status" aria-live="polite" aria-atomic="true">
    <span className="research-loading-spinner" aria-hidden="true"/>
    <span><strong>{message}</strong><small>Please wait while this operation completes.</small></span>
  </div>;
}

function Metric({ icon, tone, label, value, note }: { icon: IconName; tone?: string; label: string; value: string; note: ReactNode }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone ?? ""}`}><Icon name={icon}/></span></div><div className="metric-value">{value}</div><div className="metric-foot">{note}</div></div>;
}

export function LiveResearchApp({
  notifications,
  api,
  selectionStore,
  navigationStore,
  initialView = "overview",
  defaultTheme = "auto",
  userName = "Researcher",
  workspaceName = "Research workspace",
  signalHealth,
  onNotify,
  onOverlayChange,
  floatingLayer,
}: LiveResearchAppProps) {
  const dark = useShellDarkMode(defaultTheme);
  const initialized = useRef(false);
  const walkthroughAutoOpened = useRef(false);
  const [view, setView] = useState<ResearchView>(() => navigationStore?.readView() ?? initialView);
  const showingStatus = view === "status";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [sourceTypes, setSourceTypes] = useState<SourceType[]>([]);
  const [investigationRecipes, setInvestigationRecipes] = useState<InvestigationRecipe[]>([]);
  const [live, setLive] = useState<LiveState>(emptyLiveState);
  const [pagination, setPagination] = useState<Pagination>(emptyPagination);
  const [answer, setAnswer] = useState<QuestionResult | null>(null);
  const [opportunityDetail, setOpportunityDetail] = useState<Opportunity | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<PendingQuestion | null>(null);
  const [loadingQuestion, setLoadingQuestion] = useState<{ id: string; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [operationMessage, setOperationMessage] = useState("");
  const [error, setError] = useState("");
  const [workspaceDialog, setWorkspaceDialog] = useState(false);
  const [projectDialog, setProjectDialog] = useState(false);
  const [projectDeletion, setProjectDeletion] = useState<{ project: Project; impact: ProjectDeletionImpact } | null>(null);
  const [taskDialog, setTaskDialog] = useState(false);
  const [taskEditor, setTaskEditor] = useState<ResearchTask | null>(null);
  const [taskDeletion, setTaskDeletion] = useState<ResearchTask | null>(null);
  const [investigationSeed, setInvestigationSeed] = useState<InvestigationSeed | null>(null);
  const [programDialog, setProgramDialog] = useState(false);
  const [programActivity, setProgramActivity] = useState<{ program: ResearchProgram; frontier: DiscoveryFrontierEntry[]; pagination: Pagination; summary: DiscoveryFrontierSummary } | null>(null);
  const [ruleEditor, setRuleEditor] = useState<ProjectPolicyRule | "new" | null>(null);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [walkthroughLoaded, setWalkthroughLoaded] = useState(false);
  const [walkthroughProgress, setWalkthroughProgress] = useState<ResearchWalkthroughProgress>(defaultWalkthroughProgress);
  const [guidedSetup, setGuidedSetup] = useState<GuidedSetupProgress>(defaultGuidedSetupProgress);
  const [researchPreferences, setResearchPreferences] = useState<ResearchPreferences>(defaultResearchPreferences);
  const [storageEntitlement, setStorageEntitlement] = useState<StorageEntitlement | null>(null);
  const [storageUsage, setStorageUsage] = useState<StorageUsage | null>(null);
  const [cleanupRules, setCleanupRules] = useState<StorageCleanupRule[]>([]);
  const [cleanupPreviews, setCleanupPreviews] = useState<Record<string, StorageCleanupPreview>>({});
  const [cleanupRuleDialog, setCleanupRuleDialog] = useState(false);
  const [localToasts, setLocalToasts] = useState<string[]>([]);
  const appRootRef = useRef<HTMLDivElement>(null);
  const findingsScrollReturnRef = useRef<ScrollReturnState | null>(null);
  const guidedStageIntroOpen = researchPreferences.guidedSetupEnabled && guidedSetup.active && guidedSetup.acknowledgedStage !== guidedSetup.stage;

  const modalOpen = !showingStatus && Boolean(
    workspaceDialog || projectDialog || projectDeletion || taskDialog || taskEditor || taskDeletion || investigationSeed || cleanupRuleDialog ||
    programDialog || programActivity || ruleEditor || opportunityDetail || walkthroughOpen || guidedStageIntroOpen,
  );

  useLayoutEffect(() => {
    onOverlayChange?.(sidebarOpen || modalOpen);
    return () => onOverlayChange?.(false);
  }, [modalOpen, onOverlayChange, sidebarOpen]);

  useEffect(() => {
    const appRoot = appRootRef.current;
    if (!appRoot) return;
    return installReliableWheelScrolling(appRoot);
  }, []);

  useLayoutEffect(() => {
    if (opportunityDetail || investigationSeed || !findingsScrollReturnRef.current) return;
    const snapshot = findingsScrollReturnRef.current;
    findingsScrollReturnRef.current = null;
    let secondFrame = 0;
    const restore = () => {
      snapshot.element.scrollLeft = snapshot.left;
      snapshot.element.scrollTop = snapshot.top;
      snapshot.view?.scrollTo({ left: snapshot.windowX, top: snapshot.windowY, behavior: "auto" });
      if (snapshot.trigger?.isConnected) snapshot.trigger.focus({ preventScroll: true });
      snapshot.element.scrollLeft = snapshot.left;
      snapshot.element.scrollTop = snapshot.top;
    };
    restore();
    const firstFrame = requestAnimationFrame(() => {
      restore();
      secondFrame = requestAnimationFrame(restore);
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [investigationSeed, opportunityDetail]);

  const captureFindingsScroll = () => {
    const appRoot = appRootRef.current;
    if (!appRoot || findingsScrollReturnRef.current) return;
    const element = scrollContainerFor(appRoot);
    const view = appRoot.ownerDocument.defaultView;
    const activeElement = appRoot.ownerDocument.activeElement;
    findingsScrollReturnRef.current = {
      element,
      left: element.scrollLeft,
      top: element.scrollTop,
      trigger: activeElement instanceof HTMLElement ? activeElement : null,
      view,
      windowX: view?.scrollX ?? 0,
      windowY: view?.scrollY ?? 0,
    };
  };
  const selectionRef = useRef({ workspaceId, projectId });
  selectionRef.current = { workspaceId, projectId };
  const viewRef = useRef(view);
  viewRef.current = view;

  const notify = (message: string) => {
    if (onNotify) return onNotify(message);
    setLocalToasts((items) => [...items, message]);
    window.setTimeout(() => setLocalToasts((items) => items.slice(1)), 2800);
  };

  const beginOperation = (message: string) => {
    setOperationMessage(message);
    setBusy(true);
  };

  const endOperation = () => {
    setBusy(false);
    setOperationMessage("");
  };

  const saveWalkthroughProgress = (next: ResearchWalkthroughProgress) => {
    setWalkthroughProgress(next);
    void selectionStore?.writeWalkthroughProgress?.(next).catch(() => undefined);
  };

  const saveGuidedSetup = (next: GuidedSetupProgress) => {
    setGuidedSetup(next);
    void selectionStore?.writeGuidedSetupProgress?.(next).catch(() => undefined);
  };

  const saveResearchPreferences = (next: ResearchPreferences) => {
    const previous = researchPreferences;
    setResearchPreferences(next);
    void selectionStore?.writePreferences?.(next)
      .then((reloaded) => {
        setResearchPreferences((current) => current === next ? reloaded : current);
      })
      .catch((caught) => {
        setResearchPreferences((current) => current === next ? previous : current);
        setError(messageOf(caught));
      });
  };

  const advanceGuidedSetup = (stage: GuidedSetupStage, values: Partial<GuidedSetupProgress> = {}) => {
    setGuidedSetup((current) => {
      const next = {
        ...current,
        ...values,
        version: GUIDED_SETUP_VERSION,
        active: true,
        stage,
        acknowledgedStage: undefined,
        actionStartedStage: undefined,
        projectName: values.projectName ?? current.projectName ?? (stage === "project" ? createGuidedProjectName() : undefined),
      };
      void selectionStore?.writeGuidedSetupProgress?.(next).catch(() => undefined);
      return next;
    });
  };

  const openWalkthrough = () => {
    if (!researchPreferences.guidedSetupEnabled) {
      changeView("settings");
      notify("Enable Guided setup in Preferences to open the research guide.");
      return;
    }
    setSidebarOpen(false);
    setWalkthroughProgress((current) => current.completed ? { ...current, step: 0 } : current);
    setWalkthroughOpen(true);
  };

  const closeWalkthrough = () => {
    setWalkthroughOpen(false);
    if (!walkthroughProgress.completed) saveWalkthroughProgress({ ...walkthroughProgress, dismissed: true });
  };

  const selectedWorkspace = workspaces.find((workspace) => workspace.id === workspaceId) ?? null;
  const selectedProject = projects.find((project) => project.id === projectId) ?? null;
  const canManageProjects = selectedWorkspace?.workspace_role === "owner" || selectedWorkspace?.workspace_role === "administrator";

  const loadViewData = async (nextView: ResearchView, nextWorkspaceId: string, nextProjectId: string, offset = 0) => {
    if (nextView === "status" || !nextWorkspaceId) return;
    if (nextView === "storage") {
      const [usage, rules] = await Promise.all([
        api.getStorageUsage(nextWorkspaceId),
        api.listStorageCleanupRules(nextWorkspaceId),
      ]);
      setStorageUsage(usage);
      setCleanupRules(rules);
      setPagination(emptyPagination);
      return;
    }
    if (!nextProjectId) return;
    if (nextView === "sources") {
      const [tasks, runs] = await Promise.all([api.listTasks(nextWorkspaceId, nextProjectId), api.listRuns(nextWorkspaceId, nextProjectId, 20, offset)]);
      setLive((current) => ({ ...current, tasks, runs: runs.items }));
      setPagination(runs.pagination);
    } else if (nextView === "signals") {
      const [artifacts, concepts] = await Promise.all([api.listArtifacts(nextWorkspaceId, nextProjectId, 20, offset), api.listConcepts(nextWorkspaceId, nextProjectId, 20, offset)]);
      setLive((current) => ({ ...current, artifacts: artifacts.items, concepts: concepts.items }));
      setPagination({ ...artifacts.pagination, hasMore: artifacts.pagination.hasMore || concepts.pagination.hasMore });
    } else if (nextView === "opportunities") {
      const [opportunities, observations] = await Promise.all([api.listOpportunities(nextWorkspaceId, nextProjectId, 20, offset), api.listObservations(nextWorkspaceId, nextProjectId, 30, offset)]);
      setLive((current) => ({ ...current, opportunities: opportunities.items, observations: observations.items }));
      setPagination({ ...opportunities.pagination, hasMore: opportunities.pagination.hasMore || observations.pagination.hasMore });
    } else if (nextView === "reports") {
      const questions = await api.listQuestions(nextWorkspaceId, nextProjectId, 20, offset);
      setLive((current) => ({ ...current, questions: questions.items }));
      setPagination(questions.pagination);
      const processingQuestion = questions.items.find((question) => isPendingQuestionStatus(question.status));
      if (processingQuestion) setPendingQuestion((current) => current ?? { questionId: processingQuestion.id, questionText: processingQuestion.question_text, workspaceId: nextWorkspaceId, projectId: nextProjectId });
    } else if (nextView === "investigations") {
      const investigations = await api.listInvestigations(nextWorkspaceId, nextProjectId).catch(() => [] as Investigation[]);
      setLive((current) => ({ ...current, investigations }));
      setPagination(emptyPagination);
    } else if (nextView === "programs") {
      const programs = await api.listResearchPrograms(nextWorkspaceId, nextProjectId).catch(() => [] as ResearchProgram[]);
      setLive((current) => ({ ...current, programs }));
      setPagination(emptyPagination);
    } else if (nextView === "preferences") {
      const policyRules = await api.listProjectPolicyRules(nextWorkspaceId, nextProjectId).catch(() => [] as ProjectPolicyRule[]);
      setLive((current) => ({ ...current, policyRules }));
      setPagination(emptyPagination);
    } else {
      setPagination(emptyPagination);
    }
  };

  const refreshProject = async (nextWorkspaceId = workspaceId, nextProjectId = projectId) => {
    if (!nextWorkspaceId || !nextProjectId) {
      setLive(emptyLiveState);
      return;
    }
    const [project, runs, artifacts, concepts] = await Promise.all([
      api.getProject(nextWorkspaceId, nextProjectId),
      api.listRuns(nextWorkspaceId, nextProjectId, 7),
      api.listArtifacts(nextWorkspaceId, nextProjectId, 4),
      api.listConcepts(nextWorkspaceId, nextProjectId, 8),
    ]);
    setProjects((items) => items.map((item) => item.id === project.id ? project : item));
    setLive((current) => ({ ...current, runs: runs.items, artifacts: artifacts.items, concepts: concepts.items }));
    if (viewRef.current !== "overview" && viewRef.current !== "projects") await loadViewData(viewRef.current, nextWorkspaceId, nextProjectId, 0);
  };

  const loadWorkspace = async (nextWorkspaceId: string, preferredProjectId?: string | null) => {
    setLoading(true);
    setError("");
    try {
      const [nextProjects, nextSourceTypes, nextRecipes, nextStorageUsage, nextCleanupRules] = await Promise.all([
        api.listProjects(nextWorkspaceId),
        api.listSourceTypes(nextWorkspaceId),
        api.listInvestigationRecipes(nextWorkspaceId).catch(() => [] as InvestigationRecipe[]),
        api.getStorageUsage(nextWorkspaceId),
        api.listStorageCleanupRules(nextWorkspaceId),
      ]);
      setWorkspaceId(nextWorkspaceId);
      setProjects(nextProjects);
      setSourceTypes(nextSourceTypes);
      setInvestigationRecipes(nextRecipes);
      setStorageUsage(nextStorageUsage);
      setCleanupRules(nextCleanupRules);
      setCleanupPreviews({});
      setLive(emptyLiveState);
      setPagination(emptyPagination);
      await selectionStore?.writeWorkspaceId(nextWorkspaceId);
      const nextProject = nextProjects.find((item) => item.id === preferredProjectId) ?? nextProjects[0] ?? null;
      setProjectId(nextProject?.id ?? "");
      setAnswer(null);
      if (nextProject) {
        await selectionStore?.writeProjectId(nextProject.id);
        await refreshProject(nextWorkspaceId, nextProject.id);
      } else {
        setLive(emptyLiveState);
      }
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setLoading(false);
    }
  };

  const bootstrap = async () => {
    setLoading(true);
    setError("");
    try {
      const preferenceRequest: Promise<PreferenceLoadResult> = selectionStore?.readPreferences
        ? selectionStore.readPreferences()
          .then((value) => ({ ok: true as const, value }))
          .catch((error: unknown) => ({ ok: false as const, error }))
        : Promise.resolve({ ok: true as const, value: null });
      const [entitlement, storedWalkthrough, storedGuidedSetup, preferenceResult] = await Promise.all([
        api.getStorageEntitlement(),
        selectionStore?.readWalkthroughProgress?.().catch(() => null) ?? Promise.resolve(null),
        selectionStore?.readGuidedSetupProgress?.().catch(() => null) ?? Promise.resolve(null),
        preferenceRequest,
      ]);
      setStorageEntitlement(entitlement);
      const nextPreferences = preferenceResult.ok
        ? preferenceResult.value ?? defaultResearchPreferences
        : { ...defaultResearchPreferences, guidedSetupEnabled: false };
      if (!preferenceResult.ok) setError(messageOf(preferenceResult.error));
      setResearchPreferences(nextPreferences);
      const nextWalkthrough = storedWalkthrough?.version === RESEARCH_WALKTHROUGH_VERSION ? {
        ...storedWalkthrough,
        step: Math.min(Math.max(storedWalkthrough.step, 0), RESEARCH_WALKTHROUGH_STEP_COUNT - 1),
      } : defaultWalkthroughProgress;
      setWalkthroughProgress(nextWalkthrough);
      const nextGuidedSetup = storedGuidedSetup?.version === GUIDED_SETUP_VERSION ? storedGuidedSetup : defaultGuidedSetupProgress;
      setGuidedSetup(nextPreferences.guidedSetupEnabled ? nextGuidedSetup : { ...nextGuidedSetup, active: false });
      setWalkthroughLoaded(true);
      if (entitlement.entitlementStatus === "missing") {
        setWorkspaces([]);
        return;
      }
      const available = await api.listWorkspaces();
      setWorkspaces(available);
      if (available.length === 0) {
        if (nextPreferences.guidedSetupEnabled && !nextWalkthrough.completed && !nextWalkthrough.dismissed) {
          walkthroughAutoOpened.current = true;
          setWalkthroughOpen(true);
        } else {
          setWorkspaceDialog(true);
        }
        return;
      }
      const [storedWorkspace, storedProject] = await Promise.all([
        selectionStore?.readWorkspaceId() ?? Promise.resolve(null),
        selectionStore?.readProjectId() ?? Promise.resolve(null),
      ]);
      const workspace = available.find((item) => item.id === storedWorkspace)
        ?? available.find((item) => item.id === nextGuidedSetup.workspaceId)
        ?? available[0]!;
      await loadWorkspace(workspace.id, nextGuidedSetup.projectId ?? storedProject);
    } catch (caught) {
      setError(messageOf(caught));
      setWalkthroughLoaded(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (showingStatus || initialized.current) return;
    initialized.current = true;
    void bootstrap();
  }, [showingStatus]);

  useEffect(() => {
    if (showingStatus || storageEntitlement?.entitlementStatus !== "assigned" || !researchPreferences.guidedSetupEnabled || !walkthroughLoaded || loading || modalOpen || walkthroughAutoOpened.current) return;
    if (walkthroughProgress.completed || walkthroughProgress.dismissed) return;
    walkthroughAutoOpened.current = true;
    setWalkthroughOpen(true);
  }, [loading, modalOpen, researchPreferences.guidedSetupEnabled, showingStatus, storageEntitlement?.entitlementStatus, walkthroughLoaded, walkthroughProgress.completed, walkthroughProgress.dismissed]);

  useEffect(() => {
    if (!navigationStore) return;
    if (!navigationStore.readView()) {
      void navigationStore.writeView(viewRef.current, { replace: true }).catch((caught) => setError(messageOf(caught)));
    }
    return navigationStore.subscribe((nextView) => {
      if (!nextView || nextView === viewRef.current) return;
      setView(nextView);
      setSidebarOpen(false);
      const current = selectionRef.current;
      if (current.workspaceId && current.projectId && nextView !== "overview" && nextView !== "projects" && nextView !== "status") {
        setLoading(true);
        void loadViewData(nextView, current.workspaceId, current.projectId, 0)
          .catch((caught) => setError(messageOf(caught)))
          .finally(() => setLoading(false));
      }
    });
  }, [navigationStore]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [sidebarOpen]);

  useEffect(() => {
    if (!pendingQuestion) return;

    if (pendingQuestion.transport === "kafka") {
      const controller = new AbortController();
      const deliver = (value: QuestionResult | Error) => {
        if (controller.signal.aborted) return;
        controller.abort();
        const selection = selectionRef.current;
        if (selection.workspaceId === pendingQuestion.workspaceId && selection.projectId === pendingQuestion.projectId) {
          if (value instanceof Error) {
            setError(value.message);
            setLive((current) => ({
              ...current,
              questions: current.questions.map((question) => question.id === pendingQuestion.questionId
                ? {...question, status: "failed"} : question),
            }));
          } else {
            setLive((current) => ({
              ...current,
              questions: [value.question, ...current.questions.filter((question) => question.id !== value.question.id)],
            }));
            setAnswer(value);
            notify("Research answer is ready");
          }
        }
        setPendingQuestion((current) => current?.questionId === pendingQuestion.questionId ? null : current);
      };
      const deadline = window.setTimeout(() => deliver(new Error("The Signal answer timed out.")), 480_000);
      if (api.watchSignalAnswer) {
        void api.watchSignalAnswer(pendingQuestion.questionId, deliver, controller.signal)
          .then((subscription) => { if (!subscription.ok) deliver(new Error(subscription.error.message)); })
          .catch((error: unknown) => deliver(new Error(messageOf(error))));
      } else {
        deliver(new Error("The Signal answer subscription is unavailable."));
      }
      return () => {
        window.clearTimeout(deadline);
        controller.abort();
      };
    }

    let cancelled = false;
    let pollTimer: number | undefined;

    const poll = async () => {
      try {
        const result = await api.getQuestion(pendingQuestion.workspaceId, pendingQuestion.questionId);
        if (cancelled) return;

        const currentSelection = selectionRef.current;
        const questionBelongsToCurrentProject = currentSelection.workspaceId === pendingQuestion.workspaceId
          && currentSelection.projectId === pendingQuestion.projectId;
        if (questionBelongsToCurrentProject) {
          setLive((current) => ({
            ...current,
            questions: [result.question, ...current.questions.filter((question) => question.id !== result.question.id)],
          }));
        }

        const status = result.question.status.toLowerCase();
        const answerReady = status === "answered" && result.answer !== null;
        if (answerReady || status === "failed") {
          if (questionBelongsToCurrentProject) {
            await refreshProject(pendingQuestion.workspaceId, pendingQuestion.projectId);
            if (cancelled) return;
            setLive((current) => ({
              ...current,
              questions: [result.question, ...current.questions.filter((question) => question.id !== result.question.id)],
            }));
            setAnswer(result);
          }
          if (status === "failed") {
            setError("The research question failed before an answer was returned.");
          } else {
            notify("Research answer is ready");
          }
          setPendingQuestion((current) => current?.questionId === pendingQuestion.questionId ? null : current);
          return;
        }
      } catch (caught) {
        if (!cancelled) setError(messageOf(caught));
      }

      if (!cancelled) pollTimer = window.setTimeout(() => void poll(), 1600);
    };

    pollTimer = window.setTimeout(() => void poll(), 800);
    return () => {
      cancelled = true;
      if (pollTimer !== undefined) window.clearTimeout(pollTimer);
    };
  }, [pendingQuestion?.questionId]);

  useEffect(() => {
    if (!guidedSetup.active || guidedSetup.stage !== "evidence" || guidedSetup.acknowledgedStage !== "evidence" || !guidedSetup.workspaceId || !guidedSetup.projectId) return;
    let cancelled = false;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const [artifacts, runs, concepts, observations] = await Promise.all([
          api.listArtifacts(guidedSetup.workspaceId!, guidedSetup.projectId!, 20, 0),
          api.listRuns(guidedSetup.workspaceId!, guidedSetup.projectId!, 20, 0),
          api.listConcepts(guidedSetup.workspaceId!, guidedSetup.projectId!, 20, 0),
          api.listObservations(guidedSetup.workspaceId!, guidedSetup.projectId!, 50, 0),
        ]);
        if (cancelled) return;
        setLive((current) => ({ ...current, artifacts: artifacts.items, runs: runs.items, concepts: concepts.items, observations: observations.items }));
        const taskRuns = runs.items.filter((item) => !guidedSetup.taskId || item.task_id === guidedSetup.taskId);
        const completedRun = taskRuns.find((item) => item.status === "succeeded" && item.records_seen > 0 && (item.artifacts_created > 0 || item.artifacts_updated > 0));
        const latestRun = taskRuns[0];
        const processed = artifacts.items.find((item) => item.processing_status && !["queued", "running", "processing", "pending", "failed"].includes(item.processing_status.toLowerCase()) && !item.processing_error && Boolean(item.summary_text?.trim()));
        const hasComplaint = observations.items.some((item) => item.observation_type === "complaint" && item.evidence_count > 0);
        const hasFeatureRequest = observations.items.some((item) => item.observation_type === "feature-request" && item.evidence_count > 0);
        if (!completedRun && latestRun?.status === "failed") {
          setError(latestRun.error_summary || "The guided collection task failed.");
          return;
        }
        const processingFailure = artifacts.items.find((item) => item.processing_error || item.processing_status?.toLowerCase() === "failed");
        if (!processed && processingFailure) {
          setError(processingFailure.processing_error || "The guided artifact failed during analysis.");
          return;
        }
        if (completedRun && processed && concepts.items.length > 0 && hasComplaint && hasFeatureRequest) {
          setError("");
          advanceGuidedSetup("review-evidence");
          notify("Guided evidence is ready to review");
          return;
        }
        if (completedRun && processed) {
          const missing = [concepts.items.length === 0 ? "concepts" : "", !hasComplaint ? "complaint observation" : "", !hasFeatureRequest ? "feature-request observation" : ""].filter(Boolean);
          if (missing.length > 0) setError(`The guided artifact finished processing but is incomplete: missing ${missing.join(", ")}.`);
        }
      } catch (caught) {
        if (!cancelled) setError(messageOf(caught));
      }
      if (!cancelled) timer = window.setTimeout(() => void poll(), 2200);
    };
    void poll();
    return () => { cancelled = true; if (timer !== undefined) window.clearTimeout(timer); };
  }, [guidedSetup.acknowledgedStage, guidedSetup.active, guidedSetup.stage, guidedSetup.workspaceId, guidedSetup.projectId, guidedSetup.taskId]);

  useEffect(() => {
    if (!guidedSetup.active || guidedSetup.stage !== "finding" || guidedSetup.acknowledgedStage !== "finding" || !guidedSetup.workspaceId || !guidedSetup.projectId) return;
    let cancelled = false;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const opportunities = await api.listOpportunities(guidedSetup.workspaceId!, guidedSetup.projectId!, 20, 0);
        if (cancelled) return;
        setLive((current) => ({ ...current, opportunities: opportunities.items }));
        const candidate = opportunities.items.find((item) => item.title.trim().length > 0 && item.evidence_count > 0);
        if (candidate) {
          const detail = await api.getOpportunity(guidedSetup.workspaceId!, guidedSetup.projectId!, candidate.id);
          if (cancelled) return;
          if (detail.evidence.length === 0) {
            setError("The guided finding was created, but its supporting evidence links are incomplete.");
          } else {
            setError("");
            advanceGuidedSetup("review-finding", { findingId: detail.id });
            notify("The guided finding and its evidence are ready to review");
            return;
          }
        }
      } catch (caught) {
        if (!cancelled) setError(messageOf(caught));
      }
      if (!cancelled) timer = window.setTimeout(() => void poll(), 2400);
    };
    void poll();
    return () => { cancelled = true; if (timer !== undefined) window.clearTimeout(timer); };
  }, [guidedSetup.acknowledgedStage, guidedSetup.active, guidedSetup.stage, guidedSetup.workspaceId, guidedSetup.projectId]);

  useEffect(() => {
    if (!guidedSetup.active || guidedSetup.stage !== "answer" || guidedSetup.acknowledgedStage !== "answer" || !guidedSetup.questionId) return;
    if (answer?.question.id !== guidedSetup.questionId || answer.question.status.toLowerCase() !== "answered") return;
    if (!answer.answer?.answer_text.trim() || answer.citations.length === 0) {
      setError("The guided question was answered, but the saved answer or its evidence citations are incomplete.");
      return;
    }
    setError("");
    advanceGuidedSetup(api.resultActions ? "workflows" : "preferences");
    notify("The cited answer is ready");
  }, [answer?.question.id, answer?.question.status, api.resultActions, guidedSetup.acknowledgedStage, guidedSetup.active, guidedSetup.stage, guidedSetup.questionId]);

  const chooseProject = async (nextProjectId: string) => {
    setProjectId(nextProjectId);
    setAnswer(null);
    setLive(emptyLiveState);
    setPagination(emptyPagination);
    await selectionStore?.writeProjectId(nextProjectId);
    setLoading(true);
    setError("");
    try {
      await refreshProject(workspaceId, nextProjectId);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setLoading(false);
    }
  };

  const refresh = async () => {
    if (!workspaceId) {
      await bootstrap();
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [nextProjects, nextStorageUsage, nextCleanupRules] = await Promise.all([
        api.listProjects(workspaceId),
        api.getStorageUsage(workspaceId),
        api.listStorageCleanupRules(workspaceId),
      ]);
      setProjects(nextProjects);
      setStorageUsage(nextStorageUsage);
      setCleanupRules(nextCleanupRules);
      await refreshProject();
      notify("Research data refreshed");
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setLoading(false);
    }
  };

  const openProjectDeletion = async (project: Project) => {
    beginOperation(`Checking what will be deleted from ${project.name}`);
    setError("");
    try {
      const preview = await api.getProjectDeletionImpact(workspaceId, project.id);
      setProjectDeletion({ project, impact: preview.impact });
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      endOperation();
    }
  };

  const permanentlyDeleteProject = async (confirmation: string) => {
    if (!projectDeletion) return;
    const deletedProject = projectDeletion.project;
    beginOperation(`Permanently deleting ${deletedProject.name}`);
    setError("");
    try {
      await api.deleteProject(workspaceId, deletedProject.id, confirmation);
      const nextProjects = await api.listProjects(workspaceId);
      setProjects(nextProjects);
      setProjectDeletion(null);
      if (deletedProject.id === projectId) {
        const nextProject = nextProjects[0] ?? null;
        setProjectId(nextProject?.id ?? "");
        setAnswer(null);
        await selectionStore?.writeProjectId(nextProject?.id ?? "");
        if (nextProject) await refreshProject(workspaceId, nextProject.id);
        else setLive(emptyLiveState);
      }
      notify(`${deletedProject.name} permanently deleted`);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      endOperation();
    }
  };

  const runTask = async (task: ResearchTask) => {
    if (!selectedProject) return;
    beginOperation(`Queuing ${task.name}`);
    setError("");
    try {
      await api.runTask(workspaceId, selectedProject.id, task.task_id);
      notify(`${task.name} queued`);
      window.setTimeout(() => void refreshProject().catch((caught) => setError(messageOf(caught))), 1800);
      window.setTimeout(() => void refreshProject().catch(() => undefined), 6000);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      endOperation();
    }
  };

  const toggleTask = async (task: ResearchTask) => {
    if (!selectedProject) return;
    beginOperation(`${task.status === "active" ? "Pausing" : "Activating"} ${task.name}`);
    try {
      await api.updateTask(workspaceId, selectedProject.id, task.task_id, {
        status: task.status === "active" ? "paused" : "active",
      });
      await refreshProject();
      notify(task.status === "active" ? "Task paused" : "Task activated");
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      endOperation();
    }
  };

  const ask = async (question: string) => {
    if (!selectedProject || pendingQuestion) return;
    beginOperation("Submitting the research question");
    setError("");
    try {
      const queued = await api.askQuestion(workspaceId, selectedProject.id, question);
      const queuedQuestion: QuestionSummary = {
        id: queued.questionId,
        question_text: question,
        status: queued.status,
        created_at: new Date().toISOString(),
        answered_at: null,
        answer_id: null,
        answer_text: null,
        model_ref: null,
        confidence: null,
        source: "openwebui",
      };
      setAnswer(null);
      setLive((current) => ({
        ...current,
        questions: [queuedQuestion, ...current.questions.filter((item) => item.id !== queued.questionId)],
      }));
      setPendingQuestion({
        transport: queued.transport,
        questionId: queued.questionId,
        questionText: question,
        workspaceId,
        projectId: selectedProject.id,
      });
      if (guidedSetup.active && guidedSetup.stage === "question" && guidedSetup.projectId === selectedProject.id) {
        advanceGuidedSetup("answer", { questionId: queued.questionId });
      }
      notify("Research question queued");
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      endOperation();
    }
  };

  const openQuestion = async (questionId: string) => {
    const question = live.questions.find((item) => item.id === questionId);
    setLoadingQuestion({ id: questionId, text: question?.question_text || "Saved research question" });
    setAnswer(null);
    beginOperation("Loading the saved research answer");
    setError("");
    try {
      setAnswer(await api.getQuestion(workspaceId, questionId));
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setLoadingQuestion((current) => current?.id === questionId ? null : current);
      endOperation();
    }
  };

  const openOpportunity = async (opportunityId: string, preserveFindingsScroll = false) => {
    if (!selectedProject) return;
    if (preserveFindingsScroll) captureFindingsScroll();
    beginOperation("Loading the finding and its supporting evidence");
    setError("");
    try { setOpportunityDetail(await api.getOpportunity(workspaceId, selectedProject.id, opportunityId)); }
    catch (caught) {
      if (preserveFindingsScroll) findingsScrollReturnRef.current = null;
      setError(messageOf(caught));
    }
    finally { endOperation(); }
  };

  const openProjectCreation = () => {
    if (!workspaceId) {
      setWorkspaceDialog(true);
      return;
    }
    setProjectDialog(true);
  };

  const openInvestigation = (seed: InvestigationSeed = { targetKind: "topic" }, preserveFindingsScroll = false) => {
    if (!selectedProject) {
      if (preserveFindingsScroll) findingsScrollReturnRef.current = null;
      openProjectCreation();
      return;
    }
    if (preserveFindingsScroll) captureFindingsScroll();
    setInvestigationSeed(seed);
  };

  const changeProgramStatus = async (program: ResearchProgram, status: "active" | "paused" | "stopped") => {
    if (!selectedProject) return;
    beginOperation(`${status === "active" ? "Resuming" : status === "paused" ? "Pausing" : "Stopping"} ${program.name}`); setError("");
    try {
      await api.updateResearchProgram(workspaceId, selectedProject.id, program.id, status);
      await refreshProject();
      notify(status === "active" ? "Continuous scanning resumed" : status === "paused" ? "Continuous scanning paused" : "Research program stopped");
    } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
  };

  const openProgramActivity = async (program: ResearchProgram) => {
    if (!selectedProject) return;
    beginOperation(`Loading crawl activity for ${program.name}`); setError("");
    try {
      const limit = window.innerWidth <= 580 ? 4 : window.innerHeight <= 800 ? 7 : 10;
      const result = await api.listDiscoveryFrontier(workspaceId, selectedProject.id, program.id, limit, 0);
      setProgramActivity({ program, frontier: result.items, pagination: result.pagination, summary: result.summary });
    } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
  };

  const changeProgramActivityPage = async (offset: number) => {
    if (!selectedProject || !programActivity) return;
    beginOperation(`Loading page ${Math.floor(offset / programActivity.pagination.limit) + 1} of ${programActivity.program.name}`); setError("");
    try {
      const result = await api.listDiscoveryFrontier(workspaceId, selectedProject.id, programActivity.program.id, programActivity.pagination.limit, offset);
      setProgramActivity({ ...programActivity, frontier: result.items, pagination: result.pagination, summary: result.summary });
    } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
  };

  const reevaluateEvidence = async () => {
    if (!selectedProject) return;
    beginOperation("Queuing evidence for re-evaluation");
    setError("");
    try {
      const result = await api.reevaluateProjectPolicy(workspaceId, selectedProject.id);
      notify(`${result.artifactsQueued} analyzed artifacts queued for re-evaluation`);
      if (guidedSetup.active && guidedSetup.stage === "reevaluate" && guidedSetup.projectId === selectedProject.id) {
        if (!result.batchId || result.artifactsQueued < 1 || result.queueErrors.length > 0) {
          setError(result.queueErrors.length > 0 ? `The guided re-evaluation could not queue every artifact: ${result.queueErrors.join(" · ")}` : "The guided re-evaluation did not queue the expected analyzed artifact.");
          return;
        }
        advanceGuidedSetup("finding");
      }
      window.setTimeout(() => void refreshProject().catch(() => undefined), 5000);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      endOperation();
    }
  };

  const changeView = (nextView: ResearchView) => {
    if (nextView === viewRef.current) {
      setSidebarOpen(false);
      return;
    }
    setView(nextView);
    setSidebarOpen(false);
    if (workspaceId && (projectId || nextView === "storage") && nextView !== "overview" && nextView !== "projects" && nextView !== "status") {
      setLoading(true);
      setError("");
      void loadViewData(nextView, workspaceId, projectId, 0)
        .catch((caught) => setError(messageOf(caught)))
        .finally(() => setLoading(false));
    } else {
      setPagination(emptyPagination);
    }
    void navigationStore?.writeView(nextView).catch((caught) => setError(messageOf(caught)));
  };

  useEffect(() => {
    const openPreferences = () => {
      setView("settings");
      setSidebarOpen(false);
      setPagination(emptyPagination);
      void navigationStore?.writeView("settings").catch((caught) => setError(messageOf(caught)));
    };
    window.addEventListener(USER_PREFERENCES_OPEN_EVENT, openPreferences);
    return () => window.removeEventListener(USER_PREFERENCES_OPEN_EVENT, openPreferences);
  }, [navigationStore]);

  const changePage = async (offset: number) => {
    setLoading(true);
    setError("");
    try { await loadViewData(view, workspaceId, projectId, Math.max(0, offset)); }
    catch (caught) { setError(messageOf(caught)); }
    finally { setLoading(false); }
  };

  const changeWalkthroughStep = (step: number) => {
    saveWalkthroughProgress({
      ...walkthroughProgress,
      step: Math.min(Math.max(step, 0), RESEARCH_WALKTHROUGH_STEP_COUNT - 1),
      dismissed: false,
    });
  };

  const completeWalkthrough = () => {
    saveWalkthroughProgress({
      version: RESEARCH_WALKTHROUGH_VERSION,
      step: RESEARCH_WALKTHROUGH_STEP_COUNT - 1,
      completed: true,
      dismissed: true,
    });
    setWalkthroughOpen(false);
    notify("Research guide completed");
  };

  const startGuidedSetup = () => {
    if (!researchPreferences.guidedSetupEnabled) {
      setWalkthroughOpen(false);
      changeView("settings");
      notify("Enable Guided setup in Preferences before starting the walkthrough.");
      return;
    }
    if (!guidedSetup.completed && !guidedSetup.active && (Boolean(guidedSetup.workspaceId) || guidedSetup.stage !== "workspace")) {
      saveGuidedSetup({
        ...guidedSetup,
        active: true,
        acknowledgedStage: undefined,
        projectName: guidedSetup.projectName ?? (!guidedSetup.projectId && guidedSetup.stage === "project" ? createGuidedProjectName() : undefined),
      });
      setWalkthroughOpen(false);
      if (guidedSetup.stage === "workspace") {
        if (workspaceId) {
          advanceGuidedSetup("project", { workspaceId });
          changeView("projects");
        } else setWorkspaceDialog(true);
      }
      else if (guidedSetup.stage === "project") changeView("projects");
      else if (guidedSetup.stage === "task" || guidedSetup.stage === "evidence") changeView("sources");
      else if (guidedSetup.stage === "review-evidence") changeView("signals");
      else if (guidedSetup.stage === "task-controls") changeView("sources");
      else if (guidedSetup.stage === "rule" || guidedSetup.stage === "reevaluate") changeView("preferences");
      else if (guidedSetup.stage === "finding" || guidedSetup.stage === "review-finding") changeView("opportunities");
      else if (guidedSetup.stage === "investigation") changeView("opportunities");
      else if (guidedSetup.stage === "investigation-review") changeView("investigations");
      else if (guidedSetup.stage === "program" || guidedSetup.stage === "program-review") changeView("programs");
      else if (guidedSetup.stage === "question" || guidedSetup.stage === "answer") changeView("reports");
      else if (guidedSetup.stage === "workflows") changeView(api.resultActions ? "result-actions" : "settings");
      else if (guidedSetup.stage === "preferences") changeView("settings");
      return;
    }
    const stage: GuidedSetupStage = workspaceId ? "project" : "workspace";
    const next: GuidedSetupProgress = {
      ...defaultGuidedSetupProgress,
      active: true,
      stage,
      workspaceId: workspaceId || undefined,
      projectName: createGuidedProjectName(),
    };
    saveGuidedSetup(next);
    saveWalkthroughProgress({ ...walkthroughProgress, dismissed: true });
    setWalkthroughOpen(false);
    if (workspaceId) {
      changeView("projects");
    } else {
      setWorkspaceDialog(true);
    }
  };

  const hideGuidedSetup = () => {
    saveGuidedSetup({ ...guidedSetup, active: false });
    saveWalkthroughProgress({ ...walkthroughProgress, dismissed: true });
    saveResearchPreferences({ ...researchPreferences, guidedSetupEnabled: false });
    setWalkthroughOpen(false);
    notify("Guided setup hidden. Re-enable it from Preferences whenever you want to use it again.");
  };

  const updateResearchPreferences = (updates: Partial<ResearchPreferences>) => {
    const next = { ...researchPreferences, ...updates, version: 1 as const };
    saveResearchPreferences(next);
    if (updates.guidedSetupEnabled === false) {
      saveGuidedSetup({ ...guidedSetup, active: false });
      saveWalkthroughProgress({ ...walkthroughProgress, dismissed: true });
      setWalkthroughOpen(false);
      notify("Guided setup will remain hidden until it is re-enabled in Preferences.");
    } else if (updates.guidedSetupEnabled === true) {
      notify("Guided setup enabled. Open Research help when you are ready to use it.");
    } else {
      notify("Research preferences saved");
    }
  };

  const acknowledgeGuidedStage = () => {
    saveGuidedSetup({
      ...guidedSetup,
      acknowledgedStage: guidedSetup.stage,
      actionStartedStage: ["review-evidence", "task-controls", "investigation-review", "program-review", "workflows", "preferences"].includes(guidedSetup.stage) ? guidedSetup.stage : guidedSetup.actionStartedStage,
      projectName: guidedSetup.projectName ?? (guidedSetup.stage === "project" ? createGuidedProjectName() : undefined),
    });
    if (guidedSetup.stage === "project") changeView("projects");
    else if (guidedSetup.stage === "task" || guidedSetup.stage === "evidence") changeView("sources");
    else if (guidedSetup.stage === "review-evidence") changeView("signals");
    else if (guidedSetup.stage === "task-controls") changeView("sources");
    else if (guidedSetup.stage === "rule" || guidedSetup.stage === "reevaluate") changeView("preferences");
    else if (guidedSetup.stage === "finding" || guidedSetup.stage === "review-finding") changeView("opportunities");
    else if (guidedSetup.stage === "investigation") changeView("opportunities");
    else if (guidedSetup.stage === "investigation-review") changeView("investigations");
    else if (guidedSetup.stage === "program" || guidedSetup.stage === "program-review") changeView("programs");
    else if (guidedSetup.stage === "question" || guidedSetup.stage === "answer") changeView("reports");
    else if (guidedSetup.stage === "workflows") changeView(api.resultActions ? "result-actions" : "settings");
    else if (guidedSetup.stage === "preferences") changeView("settings");
    else if (guidedSetup.stage === "complete") changeView("overview");
  };

  const guidedSetupAction = () => {
    if (guidedSetup.stage === "workspace") {
      if (workspaceId) {
        advanceGuidedSetup("project", { workspaceId });
        changeView("projects");
        setProjectDialog(true);
      } else setWorkspaceDialog(true);
    } else if (guidedSetup.stage === "project") {
      changeView("projects");
      setProjectDialog(true);
    } else if (guidedSetup.stage === "task") {
      changeView("sources");
      setTaskDialog(true);
    } else if (guidedSetup.stage === "review-evidence") {
      if (guidedSetup.actionStartedStage === "review-evidence") {
        advanceGuidedSetup("task-controls");
      } else {
        changeView("signals");
        saveGuidedSetup({ ...guidedSetup, actionStartedStage: "review-evidence" });
      }
    } else if (guidedSetup.stage === "task-controls") {
      if (guidedSetup.actionStartedStage === "task-controls") advanceGuidedSetup("rule");
      else {
        changeView("sources");
        saveGuidedSetup({ ...guidedSetup, actionStartedStage: "task-controls" });
      }
    } else if (guidedSetup.stage === "rule") {
      changeView("preferences");
      setRuleEditor("new");
    } else if (guidedSetup.stage === "reevaluate") {
      void reevaluateEvidence();
    } else if (guidedSetup.stage === "review-finding") {
      if (guidedSetup.actionStartedStage === "review-finding") {
        advanceGuidedSetup("investigation");
      } else {
        changeView("opportunities");
        const findingId = guidedSetup.findingId ?? live.opportunities[0]?.id;
        saveGuidedSetup({ ...guidedSetup, actionStartedStage: "review-finding" });
        if (findingId) void openOpportunity(findingId);
      }
    } else if (guidedSetup.stage === "investigation") {
      changeView("opportunities");
      const findingId = guidedSetup.findingId ?? live.opportunities[0]?.id;
      if (findingId) void openOpportunity(findingId);
    } else if (guidedSetup.stage === "investigation-review") {
      if (guidedSetup.actionStartedStage === "investigation-review") advanceGuidedSetup("program");
      else {
        changeView("investigations");
        saveGuidedSetup({ ...guidedSetup, actionStartedStage: "investigation-review" });
      }
    } else if (guidedSetup.stage === "program") {
      changeView("programs");
      setProgramDialog(true);
    } else if (guidedSetup.stage === "program-review") {
      if (guidedSetup.actionStartedStage === "program-review") advanceGuidedSetup("question");
      else {
        changeView("programs");
        saveGuidedSetup({ ...guidedSetup, actionStartedStage: "program-review" });
      }
    } else if (guidedSetup.stage === "question") {
      changeView("reports");
    } else if (guidedSetup.stage === "workflows") {
      if (!api.resultActions || guidedSetup.actionStartedStage === "workflows") {
        advanceGuidedSetup("preferences");
      } else {
        changeView("result-actions");
        saveGuidedSetup({ ...guidedSetup, actionStartedStage: "workflows" });
      }
    } else if (guidedSetup.stage === "preferences") {
      if (guidedSetup.actionStartedStage === "preferences") {
        saveGuidedSetup({ ...guidedSetup, active: true, stage: "complete", completed: true, acknowledgedStage: undefined, actionStartedStage: undefined });
        notify("Guided research setup completed");
      } else {
        changeView("settings");
        saveGuidedSetup({ ...guidedSetup, actionStartedStage: "preferences" });
      }
    } else if (guidedSetup.stage === "complete") {
      changeView("overview");
    }
  };

  const openWalkthroughView = (nextView: ResearchView) => {
    setWalkthroughOpen(false);
    if (!walkthroughProgress.completed) saveWalkthroughProgress({ ...walkthroughProgress, dismissed: true });
    if ((!workspaceId && nextView === "projects") || (!selectedProject && nextView !== "overview" && nextView !== "projects")) {
      openProjectCreation();
      return;
    }
    changeView(nextView);
  };

  const latestRun = live.runs[0] ?? null;
  const currentStoragePercent = storageUsage ? storageUsage.usedPercent ?? storagePercent(storageUsage.usedBytes, storageUsage.quotaBytes) : 0;
  const currentStorageTone = storageTone(currentStoragePercent, storageUsage?.warningPercent ?? 80);
  const closeActiveModal = () => {
    if (workspaceDialog) return;
    if (projectDialog) setProjectDialog(false);
    else if (taskDialog) setTaskDialog(false);
    else if (taskEditor) setTaskEditor(null);
    else if (taskDeletion) setTaskDeletion(null);
    else if (programDialog) setProgramDialog(false);
    else if (projectDeletion) setProjectDeletion(null);
    else if (ruleEditor) setRuleEditor(null);
    else if (programActivity) setProgramActivity(null);
    else if (opportunityDetail) setOpportunityDetail(null);
    else if (investigationSeed) setInvestigationSeed(null);
    else if (cleanupRuleDialog) setCleanupRuleDialog(false);
    else if (walkthroughOpen) closeWalkthrough();
    else if (guidedStageIntroOpen) hideGuidedSetup();
  };
  const modalDismissible = !workspaceDialog && !(busy && Boolean(projectDeletion || taskEditor || taskDeletion || ruleEditor || cleanupRuleDialog));
  const guideSurface = <>
    {researchPreferences.guidedSetupEnabled && guidedSetup.active && !modalOpen ? <GuidedSetupPanel stage={guidedSetup.stage} actionStarted={guidedSetup.actionStartedStage === guidedSetup.stage} onAction={guidedSetupAction} onHide={hideGuidedSetup} onRestart={startGuidedSetup}/> : null}
    {researchPreferences.guidedSetupEnabled && walkthroughLoaded && !walkthroughProgress.completed && !walkthroughProgress.dismissed && !guidedSetup.active && !modalOpen ? <button className="walkthrough-resume" onClick={openWalkthrough}><span><Icon name="report"/></span><strong>Research guide</strong><small>{guidedSetup.stage !== "workspace" ? "Resume hands-on setup" : `Step ${walkthroughProgress.step + 1} of ${RESEARCH_WALKTHROUGH_STEP_COUNT}`}</small></button> : null}
  </>;

  if (!showingStatus && storageEntitlement?.entitlementStatus === "missing") {
    return <div ref={appRootRef} className="signal-root" data-theme={dark ? "dark" : "light"}>
      <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
      <main className="entitlement-gate">
        <section className="entitlement-card" aria-labelledby="storage-entitlement-title">
          <span className="entitlement-icon"><Icon name="storage"/></span>
          <div className="eyebrow">Research access confirmed</div>
          <h1 id="storage-entitlement-title">Add storage to continue.</h1>
          <p>A Signal storage subscription is required to use projects, collection tasks, and saved research.</p>
          <div className="entitlement-plan">
            <span>Available storage plan</span><strong>1 GB</strong>
          </div>
          <div className="entitlement-note"><Icon name="check"/><span>Research application membership is active. Storage enrollment is still required.</span></div>
          <button className="button primary" disabled={loading} onClick={() => void bootstrap()}><Icon name="pulse"/>{loading ? "Checking membership" : "Check membership again"}</button>
        </section>
      </main>
    </div>;
  }

  return <div ref={appRootRef} className="signal-root" data-theme={dark ? "dark" : "light"} data-interface-font-size={researchPreferences.interfaceFontSize} data-content-font-size={researchPreferences.contentFontSize} data-dialog-font-size={researchPreferences.dialogFontSize} data-guided-stage={researchPreferences.guidedSetupEnabled && guidedSetup.active && guidedSetup.acknowledgedStage === guidedSetup.stage ? guidedSetup.stage : undefined}>
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <div className="app-shell">
      <aside id="research-navigation" className={`sidebar ${sidebarOpen ? "open" : ""}`} aria-label="Research navigation">
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true"><svg viewBox="0 0 42 42"><path d="M31 11c-5.5-3.1-13.8-2.5-17 1.2-3.8 4.4-.8 8.3 5 8.9l7.8 1c4.6.6 5.1 4.4 2.2 6.5-4.3 3-11.6 1.6-15.2-2.5"/></svg></div>
          <div><div className="brand-name">Suncoast Signal</div><div className="eyebrow">Live research workspace</div></div>
          <button className="icon-button mobile-only" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><Icon name="close"/></button>
        </div>
        <nav className="nav-stack" aria-label="Primary navigation">
          {navigation.filter(([key]) => (key !== "result-actions" || api.resultActions) && (key !== "feedback" || api.submitFeedback)).map(([key, label, icon]) => (
            <button className={`nav-item guided-nav-${key} ${view === key ? "active" : ""}`} onClick={() => changeView(key)} key={key}>
              <Icon name={icon}/><span>{label}</span>
              {!showingStatus && key === "sources" && numeric(selectedProject?.task_count) > 0 && <b>{formatCount(selectedProject?.task_count)}</b>}
              {!showingStatus && key === "signals" && numeric(selectedProject?.artifact_count) > 0 && <i>{formatCount(selectedProject?.artifact_count)}</i>}
            </button>
          ))}
          {!showingStatus && researchPreferences.guidedSetupEnabled ? <button className="nav-item guide-nav-item" onClick={openWalkthrough}><Icon name="report"/><span>Research help</span>{guidedSetup.completed || walkthroughProgress.completed ? <Icon name="check"/> : <i>{guidedSetup.stage === "workspace" ? "Guide" : "Resume"}</i>}</button> : null}
          <button type="button" className={`nav-item ${showingStatus ? "active" : ""}`} aria-current={showingStatus ? "page" : undefined} onClick={() => changeView("status")}><Icon name="pulse"/><span>Signal status</span></button>
        </nav>
        {!showingStatus && <>
        <div className="sidebar-actions">
          <button className={`button primary sidebar-new-research ${selectedProject ? "guided-task-action" : "guided-project-action"}`} onClick={() => { setSidebarOpen(false); selectedProject ? setTaskDialog(true) : openProjectCreation(); }}><Icon name="plus"/>{selectedProject ? "New task" : "New project"}</button>
          <button className="button sidebar-search" onClick={() => { setSidebarOpen(false); void refresh(); }} aria-label="Refresh research" title="Refresh research"><Icon name="pulse"/></button>
        </div>
        <div className="sidebar-status-stack">
          <div className="ingest-card"><div className="ingest-head"><span>Latest collection</span>{latestRun ? <Status value={latestRun.status}/> : <Status value="not-run"/>}</div><div className="ingest-value"><strong>{formatCount(selectedProject?.artifact_count)}</strong><span>collected artifacts</span></div><div className="progress"><span style={{ width: `${Math.min(100, live.tasks.length === 0 ? 0 : (live.tasks.filter((task) => task.latest_run_status === "succeeded").length / live.tasks.length) * 100)}%` }}/></div><div className="ingest-meta"><span>{live.tasks.length} tasks</span><span>{latestRun ? formatTime(latestRun.requested_at) : "Ready"}</span></div></div>
          <button className={`storage-card ${currentStorageTone}`} onClick={() => changeView("storage")} aria-label={`Open storage management. ${formatStorageBytes(storageUsage?.usedBytes ?? 0)} of ${formatStorageBytes(storageUsage?.quotaBytes ?? 0)} used.`}>
            <span className="storage-card-head"><span><Icon name="storage"/> Storage</span><strong>{Math.round(currentStoragePercent)}%</strong></span>
            <span className="storage-progress"><span style={{ width: `${currentStoragePercent}%` }}/></span>
            <span className="storage-card-meta"><span>{formatStorageBytes(storageUsage?.usedBytes ?? 0)} used</span><span>{formatStorageBytes(storageUsage?.quotaBytes ?? 0)} limit</span></span>
          </button>
        </div>
        </>}
        <div className="mfe-version" aria-label={`Research MFE version ${buildEnv.moduleVersion || buildEnv.buildVersion || buildEnv.buildCommit || "development"}`}>
          <span>Research MFE</span><code>{buildEnv.moduleVersion || buildEnv.buildVersion || buildEnv.buildCommit || "development"}</code>
        </div>
      </aside>

      <button className={`sidebar-backdrop ${sidebarOpen ? "open" : ""}`} onClick={() => setSidebarOpen(false)} aria-label="Close research menu" aria-hidden={!sidebarOpen} tabIndex={sidebarOpen ? 0 : -1}/>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-only" onClick={() => setSidebarOpen(true)} aria-label="Open menu" aria-expanded={sidebarOpen} aria-controls="research-navigation"><Icon name="menu"/></button>
          <div className="breadcrumbs"><span>{showingStatus ? "Signal" : "Research"}</span><i>/</i><strong>{viewLabels[view]}</strong></div>
          {!showingStatus && <>
            <button className={`mobile-storage-chip mobile-only ${currentStorageTone}`} onClick={() => changeView("storage")} aria-label="Open storage management"><Icon name="storage"/><span>{Math.round(currentStoragePercent)}%</span></button>
            <div className="topbar-actions"><span className={`connection-state ${error ? "error" : ""}`}><i/>{error ? "Needs attention" : "Backend connected"}</span><button className="button subtle" disabled={loading} onClick={() => void refresh()}><Icon name="pulse"/>{loading ? "Loading" : "Refresh"}</button></div>
          </>}
          <div className="shell-control-reserve" aria-hidden="true"/>
        </header>
        {showingStatus ? <div className="page-content"><SignalHealthPanel snapshot={signalHealth}/></div> : <>
        {view !== "feedback" && <div className="context-bar" aria-label="Research context"><label><span>Workspace</span><select value={workspaceId} onChange={(event) => void loadWorkspace(event.target.value)}>{workspaces.map((workspace) => <option value={workspace.id} key={workspace.id}>{workspaceOptionLabel(workspace, workspaces)}</option>)}</select></label><label><span>Project</span>{projects.length > 0 ? <select value={projectId} onChange={(event) => void chooseProject(event.target.value)}>{projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}</select> : <button className="text-link" onClick={openProjectCreation}>Create a project</button>}</label></div>}
        <section className="page-content" aria-busy={loading}>
          {error && <div className="error-banner"><strong>Research request failed</strong><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error"><Icon name="close"/></button></div>}
          {loading && <ResearchLoading initial={!selectedProject}/>}
          {!selectedProject && !loading && !["settings", "projects", "storage", "feedback"].includes(view) ? <EmptyProject onCreate={openProjectCreation}/> : null}
          {selectedProject && view === "overview" ? <Overview project={selectedProject} live={live} onNewTask={() => setTaskDialog(true)} onViewTasks={() => changeView("sources")}/> : null}
          {view === "projects" ? <Projects projects={projects} selectedId={projectId} canDelete={canManageProjects} busy={busy} onSelect={(id) => void chooseProject(id)} onCreate={openProjectCreation} onDelete={(project) => void openProjectDeletion(project)}/> : null}
          {selectedProject && view === "sources" ? <Tasks tasks={live.tasks} runs={live.runs} busy={busy} canDelete={canManageProjects} onCreate={() => setTaskDialog(true)} onRun={(task) => void runTask(task)} onToggle={(task) => void toggleTask(task)} onEdit={setTaskEditor} onDelete={setTaskDeletion}/> : null}
          {selectedProject && view === "programs" ? <Programs programs={live.programs} busy={busy} onCreate={() => setProgramDialog(true)} onStatus={(program, status) => void changeProgramStatus(program, status)} onOpen={(program) => void openProgramActivity(program)}/> : null}
          {selectedProject && view === "signals" ? <Evidence artifacts={live.artifacts} concepts={live.concepts} onInvestigate={(artifact) => openInvestigation({ targetKind: "artifact", targetId: artifact.id, targetName: artifact.title || "Collected source", targetUri: artifact.canonical_url || undefined, parentInvestigationId: artifact.investigation_id || undefined })}/> : null}
          {selectedProject && view === "opportunities" ? <Findings opportunities={live.opportunities} observations={live.observations} onInvestigateFinding={(item) => void openOpportunity(item.id, true)} onInvestigateObservation={(item) => openInvestigation({ targetKind: "observation", targetId: item.id, targetName: item.entity_name || item.label || item.observation_type, targetUri: item.canonical_url || undefined }, true)}/> : null}
          {selectedProject && view === "investigations" ? <Investigations investigations={live.investigations} onCreate={() => openInvestigation()}/> : null}
          {selectedProject && view === "reports" ? <Answers questions={live.questions} active={answer} pending={pendingQuestion} loadingQuestion={loadingQuestion} busy={busy} guidedQuestion={guidedSetup.active && guidedSetup.stage === "question" && guidedSetup.projectId === selectedProject.id ? GUIDED_QUESTION : undefined} onAsk={(question) => void ask(question)} onOpen={(id) => void openQuestion(id)}/> : null}
          {selectedProject && view === "result-actions" && api.resultActions ? <ResultActions key={`${workspaceId}:${projectId}`}
            api={api.resultActions} workspaceId={workspaceId} projectId={projectId} onOpenInvestigations={() => changeView("investigations")} /> : null}
          {selectedProject && view === "preferences" ? <PolicyRules rules={live.policyRules} canManage={canManageProjects} busy={busy} onCreate={() => setRuleEditor("new")} onReevaluate={() => void reevaluateEvidence()} onEdit={(rule) => setRuleEditor(rule)} onToggle={async (rule) => { beginOperation(`${rule.status === "active" ? "Disabling" : "Enabling"} ${rule.name}`); setError(""); try { await api.updateProjectPolicyRule(workspaceId, selectedProject.id, rule.id, { expectedVersion: rule.version, status: rule.status === "active" ? "disabled" : "active" }); await refreshProject(); notify(`${rule.name} ${rule.status === "active" ? "disabled" : "enabled"}`); } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); } }} onDelete={async (rule) => { beginOperation(`Deleting ${rule.name}`); setError(""); try { await api.deleteProjectPolicyRule(workspaceId, selectedProject.id, rule.id, rule.version); await refreshProject(); notify(`${rule.name} deleted`); } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); } }}/> : null}
          {view === "storage" ? <StorageView usage={storageUsage} rules={cleanupRules} previews={cleanupPreviews} projects={projects} canManage={canManageProjects} loading={loading} onRefresh={() => void loadViewData("storage", workspaceId, projectId)} onCreate={() => setCleanupRuleDialog(true)} onPreview={async (rule) => { beginOperation(`Calculating ${rule.name}`); setError(""); try { const preview = await api.previewStorageCleanupRule(workspaceId, rule.id); setCleanupPreviews((items) => ({ ...items, [rule.id]: preview })); } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); } }}/> : null}
          {view === "feedback" && api.submitFeedback ? <SignalFeedback submitFeedback={api.submitFeedback} notifications={notifications}/> : null}
          {view === "settings" ? <ResearchPreferencesView preferences={researchPreferences} onChange={updateResearchPreferences} onOpenGuide={openWalkthrough}/> : null}
          {selectedProject && ["sources", "signals", "opportunities", "reports"].includes(view) ? <PaginationControls pagination={pagination} loading={loading} onPage={changePage}/> : null}
        </section>
        </>}
      </main>
    </div>

    {!showingStatus && <>
    <ModalLayer active={modalOpen} dismissible={modalDismissible} onClose={closeActiveModal}>
    {cleanupRuleDialog && <CleanupRuleDialog projects={projects} busy={busy} onClose={() => setCleanupRuleDialog(false)} onSubmit={async (input) => {
      beginOperation("Saving the cleanup rule"); setError("");
      try {
        const created = await api.createStorageCleanupRule(workspaceId, input as unknown as JsonObject);
        setCleanupRuleDialog(false);
        const [rules, usage, preview] = await Promise.all([
          api.listStorageCleanupRules(workspaceId),
          api.getStorageUsage(workspaceId),
          api.previewStorageCleanupRule(workspaceId, created.rule.id),
        ]);
        setCleanupRules(rules);
        setStorageUsage(usage);
        setCleanupPreviews((items) => ({ ...items, [created.rule.id]: preview }));
        notify("Cleanup rule saved in preview mode");
      } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
    }}/>}
    {workspaceDialog && <WorkspaceDialog busy={busy} guided={guidedSetup.active && guidedSetup.stage === "workspace"} onSubmit={async (name) => {
      beginOperation("Creating the research workspace"); setError("");
      try {
        const existingGuidedWorkspace = guidedSetup.active && guidedSetup.stage === "workspace"
          ? workspaces.filter((workspace) => workspace.name.trim().toLowerCase() === name.trim().toLowerCase()).sort((left, right) => new Date(left.created_at).valueOf() - new Date(right.created_at).valueOf())[0]
          : undefined;
        if (existingGuidedWorkspace) {
          setWorkspaceDialog(false);
          await loadWorkspace(existingGuidedWorkspace.id);
          advanceGuidedSetup("project", { workspaceId: existingGuidedWorkspace.id });
          setProjectDialog(true);
          notify("Existing workspace selected for guided setup");
          return;
        }
        const workspace = await api.createWorkspace({ workspaceKey: `${toKey(name)}-${Date.now().toString(36).slice(-5)}`, name });
        if (!workspace.id || workspace.name !== name || workspace.status !== "active") throw new Error("The workspace was returned with incomplete or unexpected data.");
        const next = await api.listWorkspaces();
        setWorkspaces(next);
        setWorkspaceDialog(false);
        await loadWorkspace(workspace.id);
        if (guidedSetup.active && guidedSetup.stage === "workspace") advanceGuidedSetup("project", { workspaceId: workspace.id });
        setProjectDialog(true);
        notify("Workspace created");
      } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
    }}/>}
    {projectDialog && workspaceId && <ProjectDialog busy={busy} guided={guidedSetup.active && guidedSetup.stage === "project"} guidedName={guidedSetup.projectName} onClose={() => setProjectDialog(false)} onSubmit={async (input) => {
      beginOperation("Creating the research project"); setError("");
      try {
        const project = await api.createProject(workspaceId, { ...input, projectKey: `${toKey(input.name)}-${Date.now().toString(36).slice(-5)}` });
        if (!project.id || project.name !== input.name || (input.description ?? null) !== project.description || (input.researchQuestion ?? null) !== project.research_question) throw new Error("The project was created, but its saved scope does not match the values in the form.");
        const next = await api.listProjects(workspaceId);
        setProjects(next);
        setProjectDialog(false);
        await chooseProject(project.id);
        if (guidedSetup.active && guidedSetup.stage === "project") advanceGuidedSetup("task", { workspaceId, projectId: project.id });
        setTaskDialog(true);
        notify("Project created");
      } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
    }}/>}
    {taskDialog && selectedProject && <TaskDialog sourceTypes={sourceTypes.filter((source) => source.connector_available)} busy={busy} guided={guidedSetup.active && guidedSetup.stage === "task" && guidedSetup.projectId === selectedProject.id} onClose={() => setTaskDialog(false)} onSubmit={async (input) => {
      beginOperation("Creating the collection task"); setError("");
      try {
        const guidedTask = guidedSetup.active && guidedSetup.stage === "task" && guidedSetup.projectId === selectedProject.id;
        if (guidedTask && (input.sourceTypeKey !== "manual-note" || input.value !== GUIDED_TASK.value || !input.runNow)) throw new Error("The guided task must use the supplied manual note and Run immediately so its expected evidence can be verified.");
        if (guidedTask) {
          const existing = (await api.listTasks(workspaceId, selectedProject.id)).find((task) => task.name === input.name && task.source_type_key === "manual-note" && task.query_text === input.value && task.schedule_type === "manual");
          if (existing) {
            setTaskDialog(false);
            if (!existing.latest_run_status || ["failed", "cancelled"].includes(existing.latest_run_status)) await api.runTask(workspaceId, selectedProject.id, existing.task_id);
            advanceGuidedSetup("evidence", { taskId: existing.task_id });
            changeView("sources");
            await refreshProject();
            notify("Existing guided task verified and resumed");
            return;
          }
        }
        const suffix = Date.now().toString(36).slice(-6);
        const created = await api.createTask(workspaceId, selectedProject.id, {
          sourceTypeKey: input.sourceTypeKey,
          connectionKey: `${toKey(input.name)}-${suffix}`,
          name: input.name,
          credentialRef: input.credentialRef ?? undefined,
          configuration: input.configuration,
          queryKey: `${toKey(input.name)}-${suffix}`,
          queryText: input.queryText,
          queryDefinition: input.queryDefinition,
          scheduleType: input.scheduleType,
          scheduleExpression: input.scheduleType === "manual" ? undefined : input.scheduleExpression,
          scheduleTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        } as JsonObject);
        if (!created.collectionSpec.id || !created.connection.id || !created.query.id || created.collectionSpec.name !== input.name || created.collectionSpec.schedule_type !== input.scheduleType || created.connection.name !== input.name || created.connection.source_type_key !== input.sourceTypeKey || created.connection.status !== "configured" || created.query.name !== `${input.name} query`) throw new Error("The collection task was returned with incomplete or unexpected source, query, or schedule data.");
        setTaskDialog(false);
        await refreshProject();
        if (input.runNow) await api.runTask(workspaceId, selectedProject.id, created.collectionSpec.id);
        if (guidedTask) {
          advanceGuidedSetup("evidence", { taskId: created.collectionSpec.id });
          changeView("sources");
        }
        notify(input.runNow ? "Task created and queued" : "Task created");
        if (input.runNow) window.setTimeout(() => void refreshProject().catch(() => undefined), 2200);
      } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
    }}/>}
    {taskEditor && selectedProject && <TaskEditorDialog task={taskEditor} busy={busy} onClose={() => setTaskEditor(null)} onSubmit={async (input) => {
      beginOperation(`Saving ${taskEditor.name}`); setError("");
      try {
        await api.updateTask(workspaceId, selectedProject.id, taskEditor.task_id, {
          name: input.name,
          status: input.status,
          scheduleType: input.scheduleType,
          scheduleExpression: input.scheduleType === "manual" ? null : input.scheduleExpression,
          scheduleTimezone: taskEditor.schedule_timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          credentialRef: input.credentialRef ?? null,
          connectionConfiguration: input.configuration,
          queryText: input.queryText,
          queryDefinition: input.queryDefinition,
        } as JsonObject);
        setTaskEditor(null);
        await refreshProject();
        notify(`${input.name} updated`);
      } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
    }}/>}
    {taskDeletion && selectedProject && <TaskDeletionDialog task={taskDeletion} busy={busy} onClose={() => setTaskDeletion(null)} onConfirm={async (confirmation) => {
      beginOperation(`Deleting ${taskDeletion.name}`); setError("");
      try {
        const deleted = await api.deleteTask(workspaceId, selectedProject.id, taskDeletion.task_id, confirmation);
        setTaskDeletion(null);
        await refreshProject();
        setProjects(await api.listProjects(workspaceId));
        notify(`${deleted.impact.task_name} deleted; ${formatCount(deleted.impact.artifact_count)} collected artifacts retained`);
      } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
    }}/>}
    {programDialog && selectedProject && <ProgramDialog busy={busy} guided={guidedSetup.active && guidedSetup.stage === "program" && guidedSetup.projectId === selectedProject.id} onClose={() => setProgramDialog(false)} onSubmit={async (input) => {
      beginOperation(input.startNow ? "Starting the continuous research program" : "Saving the continuous research draft"); setError("");
      try {
        const guidedProgram = guidedSetup.active && guidedSetup.stage === "program" && guidedSetup.projectId === selectedProject.id;
        if (guidedProgram && (input.startNow || input.followLinks || input.maxDepth !== 0 || input.maxPagesPerCycle > GUIDED_PROGRAM.maxPages || input.sources.length !== 1 || input.sources[0] !== GUIDED_PROGRAM.sources[0])) throw new Error("The guided continuous program must remain a bounded draft with link following disabled.");
        const created = await api.createResearchProgram(workspaceId, selectedProject.id, input as unknown as JsonObject);
        if (!created.programId || created.taskCount < 1 || created.status !== (input.startNow ? "active" : "draft")) throw new Error("The continuous program was returned with incomplete or unexpected state.");
        if (guidedProgram) {
          const saved = (await api.listResearchPrograms(workspaceId, selectedProject.id)).find((program) => program.id === created.programId);
          if (!saved || saved.status !== "draft" || saved.task_count < 1) throw new Error("The guided continuous program was not saved as a verifiable draft.");
          advanceGuidedSetup("program-review", { programId: created.programId });
        }
        setProgramDialog(false);
        changeView("programs");
        await refreshProject();
        notify(input.startNow ? "Continuous research program started" : "Continuous research draft saved");
      } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
    }}/>}
    {projectDeletion && <ProjectDeletionDialog project={projectDeletion.project} impact={projectDeletion.impact} busy={busy} onClose={() => setProjectDeletion(null)} onConfirm={(confirmation) => void permanentlyDeleteProject(confirmation)}/>}
    {ruleEditor && selectedProject && <PolicyRuleDialog
      rule={ruleEditor === "new" ? null : ruleEditor}
      busy={busy}
      guided={guidedSetup.active && guidedSetup.stage === "rule" && guidedSetup.projectId === selectedProject.id}
      onClose={() => setRuleEditor(null)}
      onSubmit={async (input) => {
        beginOperation(ruleEditor === "new" ? "Creating the policy rule" : `Saving ${ruleEditor.name}`);
        setError("");
        try {
          if (ruleEditor === "new") {
            const createdRule = await api.createProjectPolicyRule(workspaceId, selectedProject.id, input as unknown as JsonObject);
            if (!createdRule.id || createdRule.project_id !== selectedProject.id || createdRule.name !== input.name || createdRule.status !== input.status || createdRule.sort_order !== input.sortOrder || !sameJson(createdRule.conditions, input.conditions) || !sameJson(createdRule.actions, input.actions)) throw new Error("The policy rule was created, but its saved conditions or actions do not match the values in the form.");
            if (guidedSetup.active && guidedSetup.stage === "rule" && guidedSetup.projectId === selectedProject.id) advanceGuidedSetup("reevaluate", { ruleId: createdRule.id });
          } else await api.updateProjectPolicyRule(workspaceId, selectedProject.id, ruleEditor.id, { ...input, expectedVersion: ruleEditor.version } as unknown as JsonObject);
          setRuleEditor(null);
          await refreshProject();
          notify(ruleEditor === "new" ? "Policy rule created" : "Policy rule updated");
        } catch (caught) {
          setError(messageOf(caught));
        } finally {
          endOperation();
        }
      }}
    />}
    {programActivity && <ProgramActivityDialog activity={programActivity} loading={busy} onPage={(offset) => void changeProgramActivityPage(offset)} onClose={() => setProgramActivity(null)}/>}
    {opportunityDetail && <OpportunityDialog
      opportunity={opportunityDetail} guided={guidedSetup.active && guidedSetup.stage === "investigation" && guidedSetup.projectId === selectedProject?.id}
      onClose={() => setOpportunityDetail(null)}
      onInvestigate={(opportunity) => { setOpportunityDetail(null); openInvestigation({ targetKind: "finding", targetId: opportunity.id, targetName: opportunity.title, targetUri: opportunity.evidence.find((item) => item.canonical_url)?.canonical_url || undefined }); }}
    />}
    {investigationSeed && selectedProject && <InvestigationDialog recipes={investigationRecipes} seed={investigationSeed} busy={busy} guided={guidedSetup.active && guidedSetup.stage === "investigation" && guidedSetup.projectId === selectedProject.id} onClose={() => setInvestigationSeed(null)} onSubmit={async (input) => {
      beginOperation("Starting the investigation"); setError("");
      try {
        const guidedInvestigation = guidedSetup.active && guidedSetup.stage === "investigation" && guidedSetup.projectId === selectedProject.id;
        if (guidedInvestigation && (input.targetKind !== "finding" || input.runNow || input.maxDepth !== 1)) throw new Error("The guided investigation must remain a one-level planned investigation linked to the finding.");
        const created = await api.createInvestigation(workspaceId, selectedProject.id, input as unknown as JsonObject);
        if (!created.investigationId || created.tasks.length < 1) throw new Error("The investigation was returned with incomplete or unexpected plan data.");
        if (guidedInvestigation) {
          if (created.queueErrors.length > 0 || created.status !== "planned") throw new Error("The guided investigation must be saved as a complete planned investigation without queued work.");
          const saved = (await api.listInvestigations(workspaceId, selectedProject.id)).find((investigation) => investigation.id === created.investigationId);
          if (!saved || saved.status !== "planned" || saved.steps.length < 1) throw new Error("The guided investigation plan could not be verified after creation.");
          advanceGuidedSetup("investigation-review", { investigationId: created.investigationId });
        } else if (![input.runNow ? "running" : "planned", "partial"].includes(created.status)) throw new Error("The investigation was returned with unexpected state.");
        setInvestigationSeed(null);
        changeView("investigations");
        await refreshProject();
        notify(created.status === "partial" ? "Investigation created with queue warnings" : "Investigation started");
        window.setTimeout(() => void refreshProject().catch(() => undefined), 2500);
        window.setTimeout(() => void refreshProject().catch(() => undefined), 8000);
      } catch (caught) { setError(messageOf(caught)); } finally { endOperation(); }
    }}/>}
    {researchPreferences.guidedSetupEnabled && guidedStageIntroOpen && <GuidedSetupDialog stage={guidedSetup.stage} onContinue={acknowledgeGuidedStage} onHide={hideGuidedSetup}/>}
    {researchPreferences.guidedSetupEnabled && walkthroughOpen && <ResearchWalkthrough
      step={walkthroughProgress.step}
      hasProject={Boolean(selectedProject)}
      onStep={changeWalkthroughStep}
      onClose={closeWalkthrough}
      onComplete={completeWalkthrough}
      onOpenView={openWalkthroughView}
      onStartGuidedSetup={startGuidedSetup}
    />}
    {operationMessage && <OperationStatus message={operationMessage}/>}
    </ModalLayer>
    {floatingLayer ? createPortal(<div className="signal-root signal-floating-root" data-theme={dark ? "dark" : "light"} data-interface-font-size={researchPreferences.interfaceFontSize} data-content-font-size={researchPreferences.contentFontSize} data-dialog-font-size={researchPreferences.dialogFontSize} data-guided-stage={researchPreferences.guidedSetupEnabled && guidedSetup.active && guidedSetup.acknowledgedStage === guidedSetup.stage ? guidedSetup.stage : undefined}>{guideSurface}</div>, floatingLayer) : guideSurface}
    <div className="toast-region" aria-live="polite">{localToasts.map((toast, index) => <div className="toast" key={`${toast}-${index}`}><Icon name="check"/><span>{toast}</span></div>)}</div>
    </>}
  </div>;
}

function EmptyProject({ onCreate }: { onCreate: () => void }) {
  return <div className="onboarding-card"><span className="metric-icon"><Icon name="folder"/></span><div className="section-kicker">Start with a focused question</div><h1>Create your first research project</h1><p>Projects keep collection tasks, evidence, extracted concepts, feedback classifications, and cited answers together.</p><button className="button primary guided-project-action" onClick={onCreate}><Icon name="plus"/>Create project</button></div>;
}

const fontSizeOptions: Array<{ value: ResearchFontSize; label: string }> = [
  { value: "standard", label: "Standard" },
  { value: "large", label: "Large" },
  { value: "extra-large", label: "Extra large" },
];

function FontSizePreference({ label, description, value, onChange }: {
  label: string;
  description: string;
  value: ResearchFontSize;
  onChange: (value: ResearchFontSize) => void;
}) {
  return <fieldset className="font-size-preference">
    <legend>{label}</legend>
    <p>{description}</p>
    <div className="preference-options">
      {fontSizeOptions.map((option) => <button type="button" className={value === option.value ? "selected" : ""} aria-pressed={value === option.value} onClick={() => onChange(option.value)} key={option.value}>{option.label}</button>)}
    </div>
  </fieldset>;
}

const storageCategoryLabels: Record<string, { label: string; description: string }> = {
  collected_data: { label: "Collected evidence", description: "Source payloads and artifact metadata" },
  generated_data: { label: "Generated research", description: "Evidence, concepts, findings, embeddings, and reports" },
  questions_answers: { label: "Research answers", description: "Questions, retrieval results, answers, and citations" },
  configuration: { label: "Workspace setup", description: "Projects, tasks, programs, rules, and preferences" },
  activity_history: { label: "Activity history", description: "Collection, processing, frontier, and audit records" },
};

function StorageView({ usage, rules, previews, projects, canManage, loading, onRefresh, onCreate, onPreview }: {
  usage: StorageUsage | null;
  rules: StorageCleanupRule[];
  previews: Record<string, StorageCleanupPreview>;
  projects: Project[];
  canManage: boolean;
  loading: boolean;
  onRefresh: () => void;
  onCreate: () => void;
  onPreview: (rule: StorageCleanupRule) => void;
}) {
  const percent = usage?.usedPercent ?? 0;
  const tone = storageTone(percent, usage?.warningPercent ?? 80);
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));
  return <>
    <PageHead kicker="Storage control" title="Know what your research is using." description="Every logical piece of workspace data is counted once. Platform indexes, caches, replicas, and shared system data do not reduce your allowance." action={<button className="button subtle" disabled={loading} onClick={onRefresh}><Icon name="pulse"/>{loading ? "Measuring" : "Refresh usage"}</button>}/>
    <section className={`storage-summary panel ${tone}`} aria-label="Workspace storage usage">
      <div className="storage-summary-copy">
        <span className="section-kicker">{usage?.entitlementStatus === "assigned" ? `${usage.planName} Google Groups tier` : "Storage tier required"}</span>
        <div className="storage-total"><strong>{formatStorageBytes(usage?.usedBytes ?? 0)}</strong><span>of {formatStorageBytes(usage?.quotaBytes ?? 0)}</span></div>
        <p>{usage?.state === "unassigned" ? "No storage subscription is assigned to the workspace owner." : usage?.state === "limit_reached" ? "This workspace has reached its configured limit." : usage?.state === "warning" ? "Storage is approaching its configured limit." : `${formatStorageBytes(usage?.availableBytes ?? 0)} remains available.`}</p>
      </div>
      <div className="storage-ring" style={{ "--storage-percent": `${Math.max(2, percent)}%` } as React.CSSProperties}><strong>{Math.round(percent)}%</strong><span>used</span></div>
      <div className="storage-summary-progress"><span style={{ width: `${percent}%` }}/></div>
    </section>
    {usage?.entitlementStatus === "missing" ? <div className="storage-warning"><Icon name="storage"/><span><strong>No Google Groups storage tier is assigned.</strong> A 1 GB, 5 GB, or 10 GB subscription group must be assigned before storage enforcement is enabled.</span></div> : null}
    {usage?.unmeteredExternalObjects ? <div className="storage-warning"><Icon name="storage"/><span><strong>{usage.unmeteredExternalObjects} external objects need a recorded size.</strong> They are visible here instead of being silently omitted from accounting.</span></div> : null}
    <div className="storage-breakdown" aria-label="Storage breakdown">
      {(usage?.categories ?? []).map((category) => {
        const copy = storageCategoryLabels[category.key] ?? { label: category.key.replace(/_/g, " "), description: "Workspace data" };
        return <article className="storage-category" key={category.key}><span className="storage-category-icon"><Icon name={category.key === "collected_data" ? "folder" : category.key === "questions_answers" ? "report" : "storage"}/></span><div><strong>{copy.label}</strong><p>{copy.description}</p><small>{category.recordCount.toLocaleString()} records</small></div><b>{formatStorageBytes(category.bytes)}</b></article>;
      })}
    </div>
    <section className="panel cleanup-panel">
      <div className="panel-head"><div><h2>Automatic cleanup</h2><p>Define safe retention rules and inspect their impact before execution is enabled.</p></div>{canManage ? <button className="button primary compact" onClick={onCreate}><Icon name="plus"/>New cleanup rule</button> : null}</div>
      <div className="cleanup-safety"><Icon name="check"/><span><strong>Preview mode is on.</strong> These rules cannot delete data yet. Activation will be a separate reviewed step.</span></div>
      {rules.length === 0 ? <div className="empty-state"><strong>No cleanup rules yet</strong>{canManage ? "Create a rule to find older artifacts and estimate how much space it could reclaim." : "A workspace owner can create retention rules."}</div> : <div className="cleanup-rule-list">{rules.map((rule) => {
        const conditions = rule.conditions && typeof rule.conditions === "object" && !Array.isArray(rule.conditions) ? rule.conditions as Record<string, unknown> : {};
        const schedule = rule.schedule && typeof rule.schedule === "object" && !Array.isArray(rule.schedule) ? rule.schedule as Record<string, unknown> : {};
        const preview = previews[rule.id];
        return <article className="cleanup-rule" key={rule.id}>
          <div className="cleanup-rule-main"><span className="cleanup-rule-icon"><Icon name="trash"/></span><div><div className="cleanup-rule-title"><strong>{rule.name}</strong><span className="tag amber">Preview only</span></div><p>{rule.project_id ? projectNames.get(rule.project_id) ?? "Selected project" : "All projects"} · older than {String(conditions.olderThanDays ?? "—")} days · {String(schedule.cadence ?? "manual")} review</p></div></div>
          <div className="cleanup-rule-result">{preview ? <><strong>{formatStorageBytes(preview.estimatedBytes)}</strong><span>{preview.artifactCount.toLocaleString()} artifacts match</span></> : <><strong>Not calculated</strong><span>Run a safe preview</span></>}</div>
          <button className="button compact" disabled={loading} onClick={() => onPreview(rule)}>Preview impact</button>
        </article>;
      })}</div>}
    </section>
  </>;
}

function CleanupRuleDialog({ projects, busy, onClose, onSubmit }: {
  projects: Project[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (input: { name: string; projectId: string | null; schedule: { cadence: "daily" | "weekly" | "monthly"; hourUtc: number }; conditions: { olderThanDays: number; sourceTypes: string[]; storageProfiles: string[] } }) => void;
}) {
  const [name, setName] = useState("Remove older collected evidence");
  const [projectId, setProjectId] = useState("");
  const [olderThanDays, setOlderThanDays] = useState(90);
  const [cadence, setCadence] = useState<"daily" | "weekly" | "monthly">("weekly");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({ name: name.trim(), projectId: projectId || null, schedule: { cadence, hourUtc: 3 }, conditions: { olderThanDays, sourceTypes: [], storageProfiles: [] } });
  };
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}><section className="research-dialog task-dialog storage-rule-dialog modal-open" role="dialog" aria-modal="true" aria-labelledby="storage-rule-title">
    <div className="modal-head"><div><span className="section-kicker">Preview-safe automation</span><h2 id="storage-rule-title">Create a cleanup rule</h2><p>The first checkpoint saves and previews the rule. It cannot delete anything.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div>
    <form className="form-body" onSubmit={submit}>
      <label className="field"><span>Rule name</span><input className="form-control" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={120} required/></label>
      <label className="field"><span>Scope</span><select className="form-control" value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="">All projects in this workspace</option>{projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}</select></label>
      <div className="form-split"><label className="field"><span>Keep recent evidence</span><select className="form-control" value={olderThanDays} onChange={(event) => setOlderThanDays(Number(event.target.value))}><option value={30}>30 days</option><option value={60}>60 days</option><option value={90}>90 days</option><option value={180}>180 days</option><option value={365}>1 year</option></select></label><label className="field"><span>Review cadence</span><select className="form-control" value={cadence} onChange={(event) => setCadence(event.target.value as typeof cadence)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label></div>
      <div className="storage-rule-note"><Icon name="trash"/><span>When execution is later enabled, removing an artifact will also remove its dependent analyses, evidence, and processing data. A confirmation and reclaim estimate will be required.</span></div>
      <div className="form-actions"><button type="button" className="button subtle" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy || name.trim().length < 2}>{busy ? "Saving…" : "Save preview rule"}</button></div>
    </form>
  </section></div>;
}

function ResearchPreferencesView({ preferences, onChange, onOpenGuide }: {
  preferences: ResearchPreferences;
  onChange: (updates: Partial<ResearchPreferences>) => void;
  onOpenGuide: () => void;
}) {
  return <>
    <PageHead kicker="Personal settings" title="Make Signal comfortable to use." description="These preferences are saved privately for your account and apply across Research sessions."/>
    <div className="preferences-layout">
      <section className="panel preference-section">
        <div className="preference-row">
          <div><div className="section-kicker">Onboarding</div><h2>Guided setup</h2><p>Show the first-login walkthrough, step dialogs, highlighted actions, and floating guide controls.</p></div>
          <button type="button" className={`preference-switch ${preferences.guidedSetupEnabled ? "on" : ""}`} role="switch" aria-checked={preferences.guidedSetupEnabled} onClick={() => onChange({ guidedSetupEnabled: !preferences.guidedSetupEnabled })}><span/>{preferences.guidedSetupEnabled ? "Shown" : "Hidden"}</button>
        </div>
        <div className="preference-note"><Icon name={preferences.guidedSetupEnabled ? "check" : "close"}/><span>{preferences.guidedSetupEnabled ? "The guide is available from Research help. It will never create records without your action." : "The guide is permanently dismissed and will not open automatically or show a launcher until you re-enable it here."}</span></div>
        {preferences.guidedSetupEnabled ? <button className="button subtle" onClick={onOpenGuide}><Icon name="report"/>Open Research help</button> : null}
      </section>

      <section className="panel preference-section">
        <div className="section-kicker">Typography</div><h2>Font sizes</h2><p className="preference-intro">Choose separate sizes for controls, research material, and focused reading surfaces. Changes apply immediately.</p>
        <div className="font-preference-grid">
          <FontSizePreference label="Interface and controls" description="Navigation, buttons, selectors, labels, and status text." value={preferences.interfaceFontSize} onChange={(interfaceFontSize) => onChange({ interfaceFontSize })}/>
          <FontSizePreference label="Research content" description="Cards, summaries, evidence, findings, rules, and saved answers." value={preferences.contentFontSize} onChange={(contentFontSize) => onChange({ contentFontSize })}/>
          <FontSizePreference label="Dialogs and guides" description="Finding details, forms, walkthroughs, and other focused dialogs." value={preferences.dialogFontSize} onChange={(dialogFontSize) => onChange({ dialogFontSize })}/>
        </div>
        <div className="preference-sample"><span>Preview</span><strong>Readable research stays traceable to its supporting evidence.</strong><p>Use the controls above to adjust each part of the interface without changing your browser settings.</p></div>
      </section>
    </div>
  </>;
}

function PaginationControls({ pagination, loading, onPage }: { pagination: Pagination; loading: boolean; onPage: (offset: number) => void }) {
  if (pagination.offset === 0 && !pagination.hasMore) return null;
  const page = Math.floor(pagination.offset / pagination.limit) + 1;
  return <nav className="pagination" aria-label="Results pages"><button className="button subtle" disabled={loading || pagination.offset === 0} onClick={() => onPage(pagination.offset - pagination.limit)}>Previous</button><span>Page {page}</span><button className="button subtle" disabled={loading || !pagination.hasMore} onClick={() => onPage(pagination.offset + pagination.limit)}>Next</button></nav>;
}

function OpportunityDialog({ opportunity, guided = false, onClose, onInvestigate }: { opportunity: Opportunity; guided?: boolean; onClose: () => void; onInvestigate: (opportunity: Opportunity) => void }) {
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="research-dialog modal-open opportunity-dialog" role="dialog" aria-modal="true" aria-label={opportunity.title}><div className="modal-head"><div><div className="section-kicker">Finding evidence</div><h2>{opportunity.title}</h2><p>{opportunity.thesis || "Evidence-backed opportunity candidate"}</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><div className="form-body"><div className="finding-evidence-list">{opportunity.evidence.length === 0 ? <div className="empty-state"><strong>No evidence detail available</strong>The finding summary is available, but no linked evidence was returned.</div> : opportunity.evidence.map((evidence) => <blockquote className="evidence-quote" key={evidence.id}><p>{evidence.excerpt || evidence.rationale || "Supporting evidence"}</p><span>{evidence.source_name} · confidence {Math.round(numeric(evidence.confidence) * 100)}%{evidence.canonical_url ? <> · <a href={evidence.canonical_url} target="_blank" rel="noreferrer">Open source ↗</a></> : null}</span></blockquote>)}</div>{guided ? <GuidedFormHint>Create a bounded follow-up plan from this finding. The tutorial will keep its generated tasks paused.</GuidedFormHint> : null}<div className="form-actions"><button type="button" className="button primary guided-investigation-action" onClick={() => onInvestigate(opportunity)}><Icon name="search"/>Start investigation</button></div></div></section></div>;
}

function Overview({ project, live, onNewTask, onViewTasks }: {
  project: Project;
  live: LiveState;
  onNewTask: () => void;
  onViewTasks: () => void;
}) {
  const successful = live.runs.filter((run) => run.status === "succeeded").length;
  return <>
    <PageHead kicker={`${project.name} · ${project.status}`} title={project.research_question || "What should we investigate next?"} description={project.description || "Configure public sources or research notes, run collection, and inspect evidence-backed signals."} action={<button className="button primary" onClick={onNewTask}><Icon name="plus"/>New collection task</button>}/>
    <div className="metrics-grid">
      <Metric icon="network" label="Collection tasks" value={formatCount(project.task_count)} note={<>{successful} successful recent runs</>}/>
      <Metric icon="report" tone="cyan" label="Artifacts" value={formatCount(project.artifact_count)} note={<>Immutable source records</>}/>
      <Metric icon="pulse" tone="amber" label="Concept signals" value={formatCount(live.concepts.length)} note={<>Top current concepts</>}/>
      <Metric icon="spark" tone="green" label="Scored opportunities" value={formatCount(project.finding_count)} note={<>{formatCount(project.observation_count)} supporting observations</>}/>
    </div>
    <div className="dashboard-grid">
      <section className="panel"><div className="panel-head"><div><h2>Recent collection activity</h2><p>The newest runs across this project.</p></div><button className="button subtle compact" onClick={onViewTasks}>Manage tasks →</button></div><RunList runs={live.runs.slice(0, 7)}/></section>
      <div className="side-stack">
        <section className="panel"><div className="panel-head"><div><h2>Top concepts</h2><p>Current evidence frequency.</p></div></div><ConceptList concepts={live.concepts.slice(0, 8)}/></section>
        <section className="panel"><div className="panel-head"><div><h2>Latest evidence</h2><p>Recently processed source material.</p></div></div><ArtifactList artifacts={live.artifacts.slice(0, 4)}/></section>
      </div>
    </div>
  </>;
}

function Projects({ projects, selectedId, canDelete, busy, onSelect, onCreate, onDelete }: { projects: Project[]; selectedId: string; canDelete: boolean; busy: boolean; onSelect: (id: string) => void; onCreate: () => void; onDelete: (project: Project) => void }) {
  return <><PageHead kicker="Saved research" title="Projects keep questions, tasks, and evidence together." description="Use the same workspace for software opportunities, market intelligence, customer voice, competitor research, or future domain packs." action={<button className="button primary guided-project-action" onClick={onCreate}><Icon name="plus"/>New project</button>}/><div className="project-grid">{projects.map((project) => <article className={`project-card ${project.id === selectedId ? "selected" : ""}`} key={project.id}><button className="project-card-open" onClick={() => onSelect(project.id)}><div className="source-card-head"><span className="project-color"/><Status value={project.status}/></div><h3>{project.name}</h3><p>{project.description || project.research_question || "No project description yet."}</p><div className="project-meta"><div className="mini-stat"><strong>{formatCount(project.task_count)}</strong><span>TASKS</span></div><div className="mini-stat"><strong>{formatCount(project.artifact_count)}</strong><span>ARTIFACTS</span></div><div className="mini-stat"><strong>{formatCount(project.observation_count)}</strong><span>OBSERVATIONS</span></div></div></button><div className="card-meta project-card-actions"><span>Updated {formatTime(project.updated_at)}</span><span>{canDelete ? <button className="button compact danger" disabled={busy} onClick={() => onDelete(project)}>Delete</button> : null}<button className="button compact subtle" onClick={() => onSelect(project.id)}>Open →</button></span></div></article>)}</div></>;
}

function Tasks({ tasks, runs, busy, canDelete, onCreate, onRun, onToggle, onEdit, onDelete }: { tasks: ResearchTask[]; runs: CollectionRun[]; busy: boolean; canDelete: boolean; onCreate: () => void; onRun: (task: ResearchTask) => void; onToggle: (task: ResearchTask) => void; onEdit: (task: ResearchTask) => void; onDelete: (task: ResearchTask) => void }) {
  return <><PageHead kicker="Collection control" title="Define what to collect, where to look, and when to run." description="Each task combines a generic source connection, a query definition, and a manual, interval, or cron schedule." action={<button className="button primary guided-task-action" onClick={onCreate}><Icon name="plus"/>New task</button>}/>{tasks.length === 0 ? <div className="empty-state panel"><strong>No collection tasks yet</strong>Create a manual note or public URL task to exercise the complete research pipeline.</div> : <div className="task-grid">{tasks.map((task) => <section className="task-card" key={task.task_id}><div className="task-card-head"><div><span className="tag blue">{task.source_type_key}</span><h3>{task.name}</h3></div><Status value={task.latest_run_status || task.status}/></div><p className="task-query">{task.query_text || "Structured query configuration"}</p><div className="task-meta"><span>Schedule<strong>{task.schedule_type}{task.schedule_expression ? ` · ${task.schedule_expression}` : ""}</strong></span><span>Artifacts<strong>{formatCount(task.latest_artifacts_created)}</strong></span><span>Last run<strong>{formatTime(task.latest_run_requested_at)}</strong></span></div>{task.latest_error_summary ? <div className="inline-error">{task.latest_error_summary}</div> : null}<div className="task-actions"><div className="card-actions"><button className="button compact subtle" disabled={busy} onClick={() => onEdit(task)}>Edit</button>{canDelete ? <button className="button compact danger" disabled={busy} onClick={() => onDelete(task)}>Delete</button> : null}</div><div className="card-actions"><button className="button subtle" disabled={busy} onClick={() => onToggle(task)}>{task.status === "active" ? "Pause" : "Activate"}</button><button className="button primary" disabled={busy || task.status !== "active"} onClick={() => onRun(task)}><Icon name="pulse"/>Run now</button></div></div></section>)}</div>}<section className="panel runs-panel"><div className="panel-head"><div><h2>Run history</h2><p>Collection outcomes and artifact counts.</p></div></div><RunList runs={runs}/></section></>;
}

function RunList({ runs }: { runs: CollectionRun[] }) {
  if (runs.length === 0) return <div className="empty-state"><strong>No runs yet</strong>Run a collection task to create the first artifact.</div>;
  return <div className="run-list">{runs.map((run) => <div className="run-row" key={run.id}><span><strong>{run.task_name}</strong><small>{run.source_type_key} · {formatTime(run.requested_at)}</small></span><span>{formatCount(run.records_seen)} seen</span><span>{formatCount(run.artifacts_created)} created</span><Status value={run.status}/></div>)}</div>;
}

function Evidence({ artifacts, concepts, onInvestigate }: { artifacts: Artifact[]; concepts: Concept[]; onInvestigate: (artifact: Artifact) => void }) {
  return <><PageHead kicker="Processed evidence" title="Trace every signal back to collected source material." description="Artifacts are immutable captures. Processing adds summaries, concepts, classifications, and optional local embeddings."/><div className="dashboard-grid"><section className="panel"><div className="panel-head"><div><h2>Collected artifacts</h2><p>Latest source records and processing state.</p></div></div><ArtifactList artifacts={artifacts} onInvestigate={onInvestigate}/></section><section className="panel"><div className="panel-head"><div><h2>Concept frequency</h2><p>Terms appearing across evidence.</p></div></div><ConceptList concepts={concepts}/></section></div></>;
}

function ArtifactList({ artifacts, onInvestigate }: { artifacts: Artifact[]; onInvestigate?: (artifact: Artifact) => void }) {
  if (artifacts.length === 0) return <div className="empty-state"><strong>No evidence collected</strong>Create and run a task to populate this view.</div>;
  return <div className="artifact-list">{artifacts.map((artifact) => <article className="artifact-row" key={artifact.id}><div className="artifact-head"><span className="tag blue">{artifact.source_type_key}</span><Status value={artifact.processing_status || (artifact.summary_text ? "ready" : "queued")}/></div><h3>{artifact.title || "Untitled source"}</h3><p>{artifact.summary_text || artifact.processing_error || "Processing has not produced a summary yet."}</p><div className="card-meta"><span>{artifact.source_name} · {formatTime(artifact.captured_at)}</span><span className="card-actions">{onInvestigate ? <button className="button compact subtle" onClick={() => onInvestigate(artifact)}>Investigate →</button> : null}{artifact.canonical_url ? <a className="button compact subtle" href={artifact.canonical_url} target="_blank" rel="noreferrer">Source ↗</a> : null}</span></div></article>)}</div>;
}

function ConceptList({ concepts }: { concepts: Concept[] }) {
  if (concepts.length === 0) return <div className="empty-state"><strong>No concepts yet</strong>Concepts appear after an artifact is processed.</div>;
  return <div className="concept-list">{concepts.map((concept) => <div className="concept-row" key={`${concept.entity_id}-${concept.window_end}`}><span><strong>{concept.display_name}</strong><small>{formatCount(concept.artifact_count)} artifacts · {formatCount(concept.distinct_source_count)} sources</small></span><span className="concept-count">{formatCount(concept.mention_count)}</span></div>)}</div>;
}

function Findings({ opportunities, observations, onInvestigateFinding, onInvestigateObservation }: { opportunities: Opportunity[]; observations: Observation[]; onInvestigateFinding: (item: Opportunity) => void; onInvestigateObservation: (item: Observation) => void }) {
  const grouped = useMemo(() => {
    const result = new Map<string, Observation[]>();
    for (const item of observations) result.set(item.observation_type, [...(result.get(item.observation_type) ?? []), item]);
    return [...result.entries()];
  }, [observations]);
  return <><PageHead kicker="Evidence-derived opportunities" title="Review scored ideas and trace every claim to its source." description="Drools promotes an opportunity only after the configured evidence rules are met. Classified observations remain visible below as the raw signals behind future candidates."/>{opportunities.length === 0 ? <div className="empty-state panel"><strong>No scored opportunities yet</strong>The pipeline has observations, but no candidate has met the promotion rules. New converging evidence will be scored against the full project history.</div> : <div className="opportunity-detail-grid">{opportunities.map((item) => { const metrics = item.metrics && typeof item.metrics === "object" && !Array.isArray(item.metrics) ? item.metrics as Record<string, unknown> : {}; const reasons = Array.isArray(metrics.reasons) ? metrics.reasons.filter((reason): reason is string => typeof reason === "string") : []; return <article className="panel opportunity-detail-card" key={item.id}><div className="panel-head"><div><div className="section-kicker">{item.finding_type.replace(/-/g, " ")} · {item.priority || "unprioritized"}</div><h2>{item.title}</h2><p>{item.thesis || "Evidence-backed opportunity candidate"}</p></div><div className="opportunity-score"><strong>{Math.round(numeric(item.current_score))}</strong><span>/ 100</span></div></div><div className="opportunity-reasons">{reasons.map((reason) => <span className="tag blue" key={reason}>{reason.replace(/-/g, " ")}</span>)}</div><div className="finding-evidence-list">{item.evidence.map((evidence) => <blockquote className="evidence-quote" key={evidence.id}><p>{evidence.excerpt || evidence.rationale || "Supporting evidence"}</p><span>{evidence.source_name} · confidence {Math.round(numeric(evidence.confidence) * 100)}%{evidence.canonical_url ? <> · <a href={evidence.canonical_url} target="_blank" rel="noreferrer">Open source ↗</a></> : null}</span></blockquote>)}</div><div className="card-meta"><span>{formatCount(item.evidence_count)} evidence items · updated {formatTime(item.updated_at)}</span><button className="button compact subtle" onClick={() => onInvestigateFinding(item)}>Investigate opportunity →</button></div></article>; })}</div>}<div className="observation-section"><PageHead kicker="Supporting observations" title="Inspect the complaints, requests, strengths, and workarounds feeding the rules." description="Observations are classifications of individual evidence items. They are not themselves scored opportunities."/>{grouped.length === 0 ? <div className="empty-state panel"><strong>No observations yet</strong>Run a task containing complaint, request, strength, or workaround language.</div> : <div className="finding-columns">{grouped.map(([type, items]) => <section className="panel" key={type}><div className="panel-head"><div><h2>{type.replace(/-/g, " ")}</h2><p>{items.length} observations</p></div></div><div className="insight-list finding-list">{items.map((item) => <div className="insight" key={item.id}><span className={`insight-icon ${item.polarity === "negative" ? "negative" : item.polarity === "positive" ? "positive" : ""}`}><Icon name={type === "complaint" ? "pain" : type === "strength" ? "strength" : "feature"}/></span><span><strong>{item.entity_name || item.label || type}</strong><p>{item.value_text || "Classified evidence"}</p><small>{item.artifact_title || "Source artifact"} · confidence {Math.round(numeric(item.confidence) * 100)}%</small><button className="button compact subtle investigate-link" onClick={() => onInvestigateObservation(item)}>Investigate this observation →</button></span>{item.canonical_url ? <a className="text-link" href={item.canonical_url} target="_blank" rel="noreferrer" aria-label="Open source in a new tab">↗</a> : null}</div>)}</div></section>)}</div>}</div></>;
}

function Programs({ programs, busy, onCreate, onStatus, onOpen }: {
  programs: ResearchProgram[]; busy: boolean; onCreate: () => void;
  onStatus: (program: ResearchProgram, status: "active" | "paused" | "stopped") => void;
  onOpen: (program: ResearchProgram) => void;
}) {
  return <><PageHead kicker="Always-on discovery" title="Configure the engine once, then let it keep scanning." description="Programs continuously revisit source searches, preserve new evidence, follow discovered links within their limits, and maintain a durable frontier until paused or stopped." action={<button className="button primary" onClick={onCreate}><Icon name="plus"/>New program</button>}/>{programs.length === 0 ? <div className="empty-state panel"><strong>No continuous programs yet</strong>Create a program with seed terms and sources to begin persistent scanning.</div> : <div className="program-grid">{programs.map((program) => <section className="panel program-card" key={program.id}><div className="panel-head"><div><div className="section-kicker">{program.mode} research</div><h2>{program.name}</h2><p>{program.description || "Always-on source discovery and monitoring."}</p></div><Status value={program.status}/></div><div className="program-metrics"><span><strong>{formatCount(program.source_count)}</strong>sources</span><span><strong>{formatCount(program.task_count)}</strong>scheduled scans</span><span><strong>{formatCount(program.frontier_pending)}</strong>pending URLs</span><span><strong>{formatCount(program.frontier_indexed)}</strong>indexed URLs</span></div><div className="card-meta"><button className="button compact subtle" disabled={busy} onClick={() => onOpen(program)}>View crawl activity →</button><div className="card-actions">{program.status === "active" ? <button className="button compact subtle" disabled={busy} onClick={() => onStatus(program, "paused")}>Pause</button> : program.status !== "stopped" ? <button className="button compact subtle" disabled={busy} onClick={() => onStatus(program, "active")}>Resume</button> : null}{program.status !== "stopped" ? <button className="button compact danger" disabled={busy} onClick={() => onStatus(program, "stopped")}>Stop</button> : null}</div></div></section>)}</div>}</>;
}

function ProgramActivityDialog({ activity, loading, onPage, onClose }: {
  activity: { program: ResearchProgram; frontier: DiscoveryFrontierEntry[]; pagination: Pagination; summary: DiscoveryFrontierSummary };
  loading: boolean;
  onPage: (offset: number) => void;
  onClose: () => void;
}) {
  const { limit, offset, hasMore } = activity.pagination;
  const page = Math.floor(offset / limit) + 1;
  const pageCount = Math.max(1, Math.ceil(activity.summary.total / limit));
  const first = activity.summary.total === 0 ? 0 : offset + 1;
  const last = Math.min(offset + activity.frontier.length, activity.summary.total);
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && !loading && onClose()}><section className="research-dialog modal-open program-activity-dialog" role="dialog" aria-modal="true" aria-label="Continuous scan activity" aria-busy={loading}><div className="modal-head"><div><h2>{activity.program.name}</h2><p>Latest discovered URLs, fetch state, retry attempts, and next scheduled visit.</p></div><button className="icon-button" disabled={loading} onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><div className="program-activity-summary"><span><strong>{formatCount(activity.summary.pending)}</strong>pending</span><span><strong>{formatCount(activity.summary.indexed)}</strong>indexed</span><span><strong>{formatCount(activity.summary.failed)}</strong>failed</span></div><div className="frontier-list">{activity.frontier.length === 0 ? <div className="empty-state"><strong>No web URLs discovered yet</strong>Structured source scans may still be running; public URLs appear here as they are found.</div> : activity.frontier.map((item) => <article className="frontier-row" key={item.id}><div><a href={item.canonical_url} target="_blank" rel="noreferrer">{item.canonical_url}</a><small>Depth {item.depth} · {item.discovered_from || "seed"} · {item.attempts} attempts</small>{item.error_summary ? <em>{item.error_summary}</em> : null}</div><span><Status value={item.status}/><small>{item.status === "indexed" ? `Fetched ${formatTime(item.last_fetched_at)}` : `Next ${formatTime(item.next_fetch_at)}`}</small></span></article>)}</div><nav className="frontier-pagination" aria-label="Discovered URL pages"><span>Showing {formatCount(first)}–{formatCount(last)} of {formatCount(activity.summary.total)} · Page {page} of {pageCount}</span><div className="card-actions"><button className="button compact subtle" disabled={loading || offset === 0} onClick={() => onPage(0)}>First</button><button className="button compact subtle" disabled={loading || offset === 0} onClick={() => onPage(Math.max(0, offset - limit))}>Previous</button><button className="button compact subtle" disabled={loading || !hasMore} onClick={() => onPage(offset + limit)}>Next</button><button className="button compact subtle" disabled={loading || !hasMore} onClick={() => onPage((pageCount - 1) * limit)}>Last</button></div></nav></section></div>;
}

function ProgramDialog({ busy, guided = false, onClose, onSubmit }: {
  busy: boolean; guided?: boolean; onClose: () => void;
  onSubmit: (input: {
    programKey: string; name: string; description?: string; seedTerms: string[]; seedUrls: string[];
    sources: string[]; googlePlayCategories?: string[]; market?: {country:string; maxApps:number; reviewLimit:number; minDownloads?:number; minRatingCount?:number; maxRating?:number; reviewAnalysis:boolean}; scanInterval: string; followLinks: boolean; maxDepth: number;
    maxLinksPerPage: number; maxPagesPerCycle: number; startNow: boolean;
  }) => void;
}) {
  const [name, setName] = useState(guided ? GUIDED_PROGRAM.name : "");
  const [description, setDescription] = useState(guided ? GUIDED_PROGRAM.description : "");
  const [terms, setTerms] = useState(guided ? GUIDED_PROGRAM.terms : "");
  const [urls, setUrls] = useState("");
  const [sources, setSources] = useState<string[]>(guided ? [...GUIDED_PROGRAM.sources] : ["apple-app-store", "google-play"]);
  const [scanInterval, setScanInterval] = useState(guided ? GUIDED_PROGRAM.scanInterval : "1d");
  const [followLinks, setFollowLinks] = useState(guided ? GUIDED_PROGRAM.followLinks : false);
  const [maxDepth, setMaxDepth] = useState(guided ? GUIDED_PROGRAM.maxDepth : 2);
  const [maxPages, setMaxPages] = useState(guided ? GUIDED_PROGRAM.maxPages : 100);
  const [startNow, setStartNow] = useState(guided ? GUIDED_PROGRAM.startNow : false);
  const [categories,setCategories] = useState("BUSINESS");
  const [country,setCountry] = useState("us");
  const [minDownloads,setMinDownloads] = useState("1000000");
  const [minRatingCount,setMinRatingCount] = useState("1000");
  const [maxRating,setMaxRating] = useState("");
  const [maxApps,setMaxApps] = useState(10);
  const [reviewLimit,setReviewLimit] = useState(25);
  const toggleSource = (source: string) => setSources((items) => items.includes(source) ? items.filter((item) => item !== source) : [...items, source]);
  const parsedTerms = terms.split(/[\n,]/).map((value) => value.trim()).filter(Boolean);
  const parsedUrls = urls.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
  const parsedCategories = [...new Set(categories.split(/[\n,]/).map(s=>s.trim().toUpperCase()).filter(Boolean))];
  const hasApple = sources.includes("apple-app-store");
  const hasPlay = sources.includes("google-play");
  const hasMarket = !guided && (hasApple || hasPlay);
  const needsTerms = hasApple || sources.includes("hacker-news");
  const valid = Boolean(name.trim()) && sources.length > 0 && (!needsTerms || parsedTerms.length > 0)
     && (!hasPlay || parsedCategories.length > 0 && parsedCategories.every(s=>/^[A-Z][A-Z0-9_]{1,49}$/.test(s)))
     && (!sources.includes("public-web") || parsedUrls.length > 0);
  return <div className="modal-layer" onMouseDown={event=>event.target===event.currentTarget&&onClose()}>
    <section className="research-dialog modal-open program-dialog" role="dialog" aria-modal="true" aria-label="Create continuous research program">
      <div className="modal-head"><div><h2>Configure a continuous scan</h2><p>Choose the data to collect, how often to scan, and which records to analyze.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div>
      <form className="form-body" onSubmit={event=>{
        event.preventDefault(); if(!valid)return;
        const market = hasMarket ? {country:country.toLowerCase(),maxApps,reviewLimit,reviewAnalysis:true,
          ...(minDownloads!==""&&hasPlay?{minDownloads:Number(minDownloads)}:{}),
          ...(minRatingCount!==""?{minRatingCount:Number(minRatingCount)}:{}),
          ...(maxRating!==""?{maxRating:Number(maxRating)}:{})}:undefined;
        onSubmit({programKey:`${toKey(name)}-${Date.now().toString(36).slice(-5)}`,name:name.trim(),description:description.trim()||undefined,
          seedTerms:parsedTerms,seedUrls:parsedUrls,sources,googlePlayCategories:hasPlay?parsedCategories:undefined,market,scanInterval,followLinks,maxDepth,maxLinksPerPage:40,maxPagesPerCycle:maxPages,startNow});
      }}>
        {guided?<GuidedFormHint>This saves a real, bounded draft. Its generated weekly task remains paused until you intentionally resume the program.</GuidedFormHint>:null}
        <div className="form-row"><label htmlFor="program-name">PROGRAM NAME</label><input id="program-name" className="form-control" value={name} onChange={e=>setName(e.target.value)} placeholder="App opportunity discovery" required autoFocus/></div>
        <div className="form-row"><label htmlFor="program-description">PURPOSE</label><textarea id="program-description" className="form-control" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Find recurring complaints and unmet needs."/></div>
        <fieldset className="source-choices"><legend>1. COLLECT FROM</legend>{[["apple-app-store","Apple App Store"],["google-play","Google Play"],["hacker-news","Hacker News"],["public-web","Public websites"]].map(([key,label])=><label className="checkbox-row" key={key}><input type="checkbox" checked={sources.includes(key!)} onChange={()=>toggleSource(key!)}/><span>{label}</span></label>)}</fieldset>
        {needsTerms&&<div className="form-row"><label htmlFor="program-terms">SEARCH TERMS — COMMA OR LINE SEPARATED</label><textarea id="program-terms" className="form-control" value={terms} onChange={e=>setTerms(e.target.value)} placeholder="scheduling, subscription tracker, creator workflow" required/></div>}
        {hasPlay&&<div className="form-row"><label htmlFor="program-categories">GOOGLE PLAY CATEGORIES</label><textarea id="program-categories" className="form-control" value={categories} onChange={e=>setCategories(e.target.value)} placeholder="BUSINESS, PRODUCTIVITY, FINANCE" required/><small>Public category codes, separated by commas or lines.</small></div>}
        {sources.includes("public-web")&&<div className="form-row"><label htmlFor="program-urls">SEED WEBSITES — ONE PER LINE</label><textarea id="program-urls" className="form-control" value={urls} onChange={e=>setUrls(e.target.value)} placeholder="https://example.com/category/apps" required/></div>}
        {hasMarket&&<fieldset className="source-choices"><legend>2. MARKETPLACE FILTERS</legend>
          <div className="form-row"><label htmlFor="program-country">STOREFRONT COUNTRY</label><input id="program-country" className="form-control" pattern="[A-Za-z]{2}" maxLength={2} value={country} onChange={e=>setCountry(e.target.value)} required/></div>
          {hasPlay&&<div className="form-row"><label htmlFor="program-downloads">GOOGLE PLAY MINIMUM DOWNLOAD BAND</label><input id="program-downloads" className="form-control" type="number" min={0} max={Number.MAX_SAFE_INTEGER} step={1} value={minDownloads} onChange={e=>setMinDownloads(e.target.value)} /><small>Public lower bound, not exact installs.</small></div>}
          <div className="form-row"><label htmlFor="program-ratings">MINIMUM RATING COUNT</label><input id="program-ratings" className="form-control" type="number" min={0} max={Number.MAX_SAFE_INTEGER} step={1} value={minRatingCount} onChange={e=>setMinRatingCount(e.target.value)} /><small>Apple has no public download count; rating count is its separate audience-size proxy.</small></div>
          <div className="form-row"><label htmlFor="program-rating-max">MAXIMUM AVERAGE RATING (OPTIONAL)</label><input id="program-rating-max" className="form-control" type="number" min={1} max={5} step={0.1} value={maxRating} onChange={e=>setMaxRating(e.target.value)} placeholder="All ratings"/><small>Leave blank to discover recurring complaints even in highly rated apps.</small></div>
          <div className="form-split"><div className="form-row"><label htmlFor="program-app-limit">MAX APPS PER SEARCH</label><input id="program-app-limit" className="form-control" type="number" min={1} max={25} value={maxApps} onChange={e=>setMaxApps(Number(e.target.value))} required/></div><div className="form-row"><label htmlFor="program-review-limit">MAX REVIEWS PER SEARCH</label><input id="program-review-limit" className="form-control" type="number" min={1} max={100} value={reviewLimit} onChange={e=>setReviewLimit(Number(e.target.value))} required/></div></div>
          <small>Individual reviews are analyzed with OpenWebUI; public listing and review availability varies by store.</small>
        </fieldset>}
        <fieldset className="source-choices"><legend>{hasMarket?"3. SCHEDULE & LIMITS":"2. SCHEDULE & LIMITS"}</legend>
          <div className="form-row"><label htmlFor="program-interval">SCAN INTERVAL</label><select id="program-interval" className="form-control" value={scanInterval} onChange={e=>setScanInterval(e.target.value)}><option value="2h">Every 2 hours</option><option value="6h">Every 6 hours</option><option value="12h">Every 12 hours</option><option value="1d">Daily</option><option value="7d">Weekly</option></select></div>
          <div className="form-row"><label htmlFor="program-depth">LINK DEPTH</label><select id="program-depth" className="form-control" value={maxDepth} onChange={e=>setMaxDepth(Number(e.target.value))}><option value={0}>Do not follow links</option><option value={1}>One level</option><option value={2}>Two levels</option><option value={3}>Three levels</option></select></div>
          <div className="form-row"><label htmlFor="program-pages">MAXIMUM PAGES PER CYCLE</label><input id="program-pages" type="number" min={1} max={1000} className="form-control" value={maxPages} onChange={e=>setMaxPages(Number(e.target.value))}/></div>
          <label className="checkbox-row"><input type="checkbox" checked={followLinks} onChange={e=>setFollowLinks(e.target.checked)}/><span>Discover and revisit public links within configured depth</span></label>
          <label className="checkbox-row"><input type="checkbox" checked={startNow} onChange={e=>setStartNow(e.target.checked)}/><span>Start scanning immediately after creation</span></label>
        </fieldset>
        <div className="form-actions"><button type="button" className="button subtle" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy||!valid}><Icon name="pulse"/>{busy?"Saving…":startNow?"Start continuous program":"Save draft program"}</button></div>
      </form>
    </section>
  </div>;
}

function Investigations({ investigations, onCreate }: { investigations: Investigation[]; onCreate: () => void }) {
  return <><PageHead kicker="Recursive research" title="Expand any result into a controlled research plan." description="Recipes create traceable child tasks for similar products, reviews, pricing, complaints, strengths, and public discussion without losing the parent result." action={<button className="button primary" onClick={onCreate}><Icon name="search"/>New investigation</button>}/>{investigations.length === 0 ? <div className="empty-state panel"><strong>No investigations yet</strong>Start with a product, website, topic, finding, or collected source.</div> : <div className="investigation-list">{investigations.map((investigation) => <section className="panel investigation-card" key={investigation.id}><div className="panel-head"><div><div className="section-kicker">{investigation.recipe_name} · depth {investigation.depth}/{investigation.max_depth}</div><h2>{investigation.target_name}</h2><p>{investigation.target_kind}{investigation.target_uri ? <> · <a href={investigation.target_uri} target="_blank" rel="noreferrer">target source ↗</a></> : null}</p></div><Status value={investigation.status}/></div><div className="investigation-steps">{investigation.steps.map((step) => <div className="investigation-step" key={step.id}><span className="step-order">{step.step_order + 1}</span><span><strong>{step.name}</strong><small>{step.source_type_key} · {formatCount(step.latest_artifacts_created)} artifacts</small>{step.error_summary ? <em>{step.error_summary}</em> : null}</span><Status value={step.latest_run_status || step.status}/></div>)}</div><div className="card-meta"><span>Started {formatTime(investigation.created_at)}</span><span>{investigation.steps.length} child tasks</span></div></section>)}</div>}</>;
}

function InvestigationDialog({ recipes, seed, busy, guided = false, onClose, onSubmit }: {
  recipes: InvestigationRecipe[];
  seed: InvestigationSeed;
  busy: boolean;
  guided?: boolean;
  onClose: () => void;
  onSubmit: (input: {
    recipeKey: string; recipeVersion: string; targetKind: InvestigationSeed["targetKind"];
    targetId?: string; targetName: string; targetUri?: string; parentInvestigationId?: string; maxDepth: number; runNow: boolean;
  }) => void;
}) {
  const preferred = recipes.find((recipe) => recipe.recipe_key === "product-landscape") ?? recipes[0];
  const [recipeValue, setRecipeValue] = useState(preferred ? `${preferred.recipe_key}@${preferred.version}` : "product-landscape@1.0.0");
  const [targetKind, setTargetKind] = useState<InvestigationSeed["targetKind"]>(seed.targetKind);
  const [targetName, setTargetName] = useState(seed.targetName ?? "");
  const [targetUri, setTargetUri] = useState(seed.targetUri ?? "");
  const [maxDepth, setMaxDepth] = useState(guided ? 1 : 2);
  const [runNow, setRunNow] = useState(!guided);
  const selected = recipes.find((recipe) => `${recipe.recipe_key}@${recipe.version}` === recipeValue) ?? preferred;
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="research-dialog modal-open task-dialog" role="dialog" aria-modal="true" aria-label="Start investigation"><div className="modal-head"><div><h2>Investigate a research result</h2><p>Create a bounded child-research plan with full lineage back to this target.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><form className="form-body" onSubmit={(event) => { event.preventDefault(); if (!selected || !targetName.trim()) return; onSubmit({ recipeKey: selected.recipe_key, recipeVersion: selected.version, targetKind, targetId: seed.targetId, targetName: targetName.trim(), targetUri: targetUri.trim() || undefined, parentInvestigationId: seed.parentInvestigationId, maxDepth, runNow }); }}>{guided ? <GuidedFormHint>This creates a real one-level investigation plan. Its generated collection tasks remain paused until you intentionally run them.</GuidedFormHint> : null}<div className="form-row"><label htmlFor="investigation-recipe">RESEARCH RECIPE</label><select id="investigation-recipe" className="form-control" value={recipeValue} onChange={(event) => setRecipeValue(event.target.value)}>{recipes.map((recipe) => <option value={`${recipe.recipe_key}@${recipe.version}`} key={`${recipe.recipe_key}@${recipe.version}`}>{recipe.name}</option>)}</select>{selected?.description ? <small className="field-help">{selected.description}</small> : null}</div><div className="form-split"><div className="form-row"><label htmlFor="investigation-target-kind">TARGET TYPE</label><select id="investigation-target-kind" className="form-control" value={targetKind} onChange={(event) => setTargetKind(event.target.value as InvestigationSeed["targetKind"])}><option value="topic">Topic or product</option><option value="entity">Entity</option><option value="finding">Finding</option><option value="observation">Observation</option><option value="artifact">Collected source</option></select></div><div className="form-row"><label htmlFor="investigation-depth">MAXIMUM DEPTH</label><select id="investigation-depth" className="form-control" value={maxDepth} onChange={(event) => setMaxDepth(Number(event.target.value))}><option value={0}>This target only</option><option value={1}>One child level</option><option value={2}>Two child levels</option><option value={3}>Three child levels</option></select></div></div><div className="form-row"><label htmlFor="investigation-target">TARGET NAME OR SEARCH TERM</label><input id="investigation-target" className="form-control" value={targetName} onChange={(event) => setTargetName(event.target.value)} placeholder="Product, website, company, topic, or result" required autoFocus/></div><div className="form-row"><label htmlFor="investigation-uri">TARGET URL — OPTIONAL</label><input id="investigation-uri" type="url" className="form-control" value={targetUri} onChange={(event) => setTargetUri(event.target.value)} placeholder="https://example.com"/></div><label className="checkbox-row"><input type="checkbox" checked={runNow} onChange={(event) => setRunNow(event.target.checked)}/><span>Create and run the child research tasks immediately</span></label><div className="form-actions"><button type="button" className="button subtle" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy || !selected}><Icon name="search"/>{busy ? "Starting…" : "Start investigation"}</button></div></form></section></div>;
}

function PolicyRules({ rules, canManage, busy, onCreate, onReevaluate, onEdit, onToggle, onDelete }: { rules: ProjectPolicyRule[]; canManage: boolean; busy: boolean; onCreate: () => void; onReevaluate: () => void; onEdit: (rule: ProjectPolicyRule) => void; onToggle: (rule: ProjectPolicyRule) => void; onDelete: (rule: ProjectPolicyRule) => void }) {
  const conditionSummary = (rule: ProjectPolicyRule) => {
    const parts: string[] = [];
    if (rule.conditions.minimum_complaints > 0) parts.push(`${rule.conditions.minimum_complaints}+ complaints`);
    if (rule.conditions.minimum_feature_requests > 0) parts.push(`${rule.conditions.minimum_feature_requests}+ feature requests`);
    if (rule.conditions.minimum_distinct_sources > 0) parts.push(`${rule.conditions.minimum_distinct_sources}+ sources`);
    if (rule.conditions.maximum_rating !== null) parts.push(`rating ≤ ${rule.conditions.maximum_rating}`);
    return parts.length > 0 ? parts.join(" · ") : "All processed evidence";
  };
  return <><PageHead kicker="Project policy" title="Tune how evidence becomes an opportunity." description="These versioned rules are inserted into the Drools session with each evaluation. Existing analyzed evidence can be re-evaluated without recollecting any source." action={canManage ? <div className="page-head-actions"><button className="button subtle guided-reevaluate-action" disabled={busy || rules.length === 0} onClick={onReevaluate}><Icon name="pulse"/>Re-evaluate evidence</button><button className="button primary guided-rule-action" disabled={busy} onClick={onCreate}><Icon name="plus"/>New rule</button></div> : undefined}/>{rules.length === 0 ? <div className="empty-state panel"><strong>No policy rules are available</strong>Project defaults appear after the policy-rule database migration has completed.</div> : <div className="policy-rule-list">{rules.map((rule) => <article className={`panel policy-rule-card ${rule.status === "disabled" ? "disabled" : ""}`} key={rule.id}><div className="panel-head"><div><div className="section-kicker">Version {rule.version} · order {rule.sort_order}</div><h2>{rule.name}</h2><p>{rule.description || conditionSummary(rule)}</p></div><Status value={rule.status}/></div><div className="policy-rule-body"><div><span>WHEN</span><strong>{conditionSummary(rule)}</strong></div><div><span>SCORE</span><strong>complaints × {rule.actions.complaint_weight} · requests × {rule.actions.feature_request_weight} · sources × {rule.actions.source_weight}</strong></div><div><span>CAP</span><strong>{rule.actions.maximum_score_contribution} points{rule.actions.promote_immediately ? " · immediate promotion" : ""}</strong></div></div>{canManage ? <div className="card-meta policy-rule-actions"><span>Reason: {rule.actions.reason}</span><span><button className="button compact subtle" disabled={busy} onClick={() => onEdit(rule)}>Edit</button><button className="button compact subtle" disabled={busy} onClick={() => onToggle(rule)}>{rule.status === "active" ? "Disable" : "Enable"}</button><button className="button compact danger" disabled={busy} onClick={() => onDelete(rule)}>Delete</button></span></div> : null}</article>)}</div>}</>;
}

function PolicyRuleDialog({ rule, busy, guided = false, onClose, onSubmit }: { rule: ProjectPolicyRule | null; busy: boolean; guided?: boolean; onClose: () => void; onSubmit: (input: Record<string, unknown>) => void }) {
  const [name, setName] = useState(rule?.name ?? (guided ? GUIDED_RULE.name : ""));
  const [description, setDescription] = useState(rule?.description ?? (guided ? GUIDED_RULE.description : ""));
  const [status, setStatus] = useState<"active" | "disabled">(rule?.status ?? "active");
  const [sortOrder, setSortOrder] = useState(rule?.sort_order ?? 400);
  const [minimumComplaints, setMinimumComplaints] = useState(rule?.conditions.minimum_complaints ?? (guided ? 1 : 0));
  const [minimumFeatureRequests, setMinimumFeatureRequests] = useState(rule?.conditions.minimum_feature_requests ?? (guided ? 1 : 0));
  const [minimumSources, setMinimumSources] = useState(rule?.conditions.minimum_distinct_sources ?? (guided ? 1 : 0));
  const [maximumRating, setMaximumRating] = useState(rule?.conditions.maximum_rating?.toString() ?? "");
  const [complaintWeight, setComplaintWeight] = useState(rule?.actions.complaint_weight ?? (guided ? 40 : 0));
  const [featureWeight, setFeatureWeight] = useState(rule?.actions.feature_request_weight ?? (guided ? 30 : 0));
  const [sourceWeight, setSourceWeight] = useState(rule?.actions.source_weight ?? (guided ? 20 : 0));
  const [maximumContribution, setMaximumContribution] = useState(rule?.actions.maximum_score_contribution ?? (guided ? 100 : 50));
  const [priority, setPriority] = useState(rule?.actions.priority ?? (guided ? 200 : 100));
  const [revisitHours, setRevisitHours] = useState(rule?.actions.revisit_hours ?? (guided ? 24 : 168));
  const [promoteImmediately, setPromoteImmediately] = useState(rule?.actions.promote_immediately ?? guided);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    onSubmit({
      ...(rule ? {} : { ruleKey: toKey(trimmedName) }),
      name: trimmedName,
      description: description.trim() || null,
      decisionPoint: "artifact-processing",
      status,
      sortOrder,
      conditions: {
        minimum_complaints: minimumComplaints,
        minimum_feature_requests: minimumFeatureRequests,
        minimum_strengths: rule?.conditions.minimum_strengths ?? 0,
        minimum_distinct_sources: minimumSources,
        minimum_rating_count: rule?.conditions.minimum_rating_count ?? 0,
        maximum_rating: maximumRating.trim() ? Number(maximumRating) : null,
        minimum_engagement_score: rule?.conditions.minimum_engagement_score ?? 0,
        source_types: rule?.conditions.source_types ?? [],
      },
      actions: {
        base_score: rule?.actions.base_score ?? 0,
        complaint_weight: complaintWeight,
        feature_request_weight: featureWeight,
        source_weight: sourceWeight,
        strength_weight: rule?.actions.strength_weight ?? 0,
        maximum_score_contribution: maximumContribution,
        priority,
        revisit_hours: revisitHours,
        minimum_confidence: rule?.actions.minimum_confidence ?? null,
        use_ai_summary: rule?.actions.use_ai_summary ?? null,
        promote_immediately: promoteImmediately,
        reason: rule?.actions.reason ?? toKey(trimmedName),
      },
    });
  };
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}><section className="research-dialog modal-open policy-rule-dialog" role="dialog" aria-modal="true" aria-label={rule ? `Edit ${rule.name}` : "Create policy rule"}><div className="modal-head"><div><h2>{rule ? "Edit policy rule" : "Create a policy rule"}</h2><p>Conditions decide when the rule matches. Weights determine how much matching evidence contributes to the 60-point promotion threshold.</p></div><button className="icon-button" disabled={busy} onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><form className="form-body" onSubmit={submit}><div className="form-row"><label htmlFor="policy-rule-name">RULE NAME</label><input id="policy-rule-name" className="form-control" value={name} onChange={(event) => setName(event.target.value)} required autoFocus/></div><div className="form-row"><label htmlFor="policy-rule-description">PURPOSE</label><textarea id="policy-rule-description" className="form-control" value={description} onChange={(event) => setDescription(event.target.value)}/></div><div className="form-split"><NumberField id="rule-min-complaints" label="MINIMUM COMPLAINTS" value={minimumComplaints} onChange={setMinimumComplaints}/><NumberField id="rule-min-features" label="MINIMUM FEATURE REQUESTS" value={minimumFeatureRequests} onChange={setMinimumFeatureRequests}/><NumberField id="rule-min-sources" label="MINIMUM SOURCES" value={minimumSources} onChange={setMinimumSources}/><div className="form-row"><label htmlFor="rule-max-rating">MAXIMUM RATING — OPTIONAL</label><input id="rule-max-rating" type="number" min={0} max={5} step={0.1} className="form-control" value={maximumRating} onChange={(event) => setMaximumRating(event.target.value)}/></div></div><div className="policy-rule-divider">SCORE CONTRIBUTION</div><div className="form-split"><NumberField id="rule-complaint-weight" label="POINTS PER COMPLAINT" value={complaintWeight} onChange={setComplaintWeight}/><NumberField id="rule-feature-weight" label="POINTS PER REQUEST" value={featureWeight} onChange={setFeatureWeight}/><NumberField id="rule-source-weight" label="POINTS PER SOURCE" value={sourceWeight} onChange={setSourceWeight}/><NumberField id="rule-score-cap" label="MAXIMUM POINTS" value={maximumContribution} onChange={setMaximumContribution}/><NumberField id="rule-priority" label="PRIORITY" value={priority} onChange={setPriority}/><NumberField id="rule-revisit" label="REVISIT HOURS" value={revisitHours} onChange={setRevisitHours}/><NumberField id="rule-order" label="EVALUATION ORDER" value={sortOrder} onChange={setSortOrder}/><div className="form-row"><label htmlFor="rule-status">STATUS</label><select id="rule-status" className="form-control" value={status} onChange={(event) => setStatus(event.target.value as "active" | "disabled")}><option value="active">Active</option><option value="disabled">Disabled</option></select></div></div><label className="checkbox-row"><input type="checkbox" checked={promoteImmediately} onChange={(event) => setPromoteImmediately(event.target.checked)}/><span>Promote immediately when this rule matches, even below 60 points</span></label><div className="form-actions"><button type="button" className="button subtle" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy || !name.trim()}>{busy ? "Saving…" : rule ? "Save new version" : "Create rule"}</button></div></form></section></div>;
}

function NumberField({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (value: number) => void }) {
  return <div className="form-row"><label htmlFor={id}>{label}</label><input id={id} type="number" min={0} className="form-control" value={value} onChange={(event) => onChange(Number(event.target.value))}/></div>;
}

const opportunityQuestion = "Which recurring software problems are people paying to solve? Rank the three best opportunities for a solo developer with little time for support. Include specific evidence for and against each idea.";

function Answers({ questions, active, pending, loadingQuestion, busy, guidedQuestion, onAsk, onOpen }: { questions: QuestionSummary[]; active: QuestionResult | null; pending: PendingQuestion | null; loadingQuestion: { id: string; text: string } | null; busy: boolean; guidedQuestion?: string; onAsk: (question: string) => void; onOpen: (id: string) => void }) {
  const [question, setQuestion] = useState(guidedQuestion ?? "");
  const questionInput = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (guidedQuestion) setQuestion(guidedQuestion); }, [guidedQuestion]);
  const submit = (event: FormEvent) => { event.preventDefault(); const value = question.trim(); if (value) { onAsk(value); setQuestion(""); } };
  return <><PageHead kicker="Evidence-grounded research" title="Ask the collected evidence a focused question." description="Question and answer history comes from your user-owned OpenWebUI chats. Evidence citations are saved with each research chat; insufficient evidence produces an explicit limitation."/><div className="answer-layout"><section className="panel"><form className="question-form" onSubmit={submit}>
    <label htmlFor="research-question-live">QUESTION</label>
    <textarea id="research-question-live" ref={questionInput} className="form-control" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="What complaints and requested features recur most often?" required/>
    <div className="form-actions">
      {!guidedQuestion && !question.trim() && <button type="button" className="text-link" disabled={Boolean(pending) || busy} onClick={() => {
        setQuestion(opportunityQuestion);
        questionInput.current?.focus();
      }}>Try a paid opportunities question</button>}
      <button className="button primary" disabled={Boolean(pending) || busy || question.trim().length < 3}><Icon name="spark"/>{pending ? "Researching…" : "Ask evidence"}</button>
    </div>
  </form><div className="panel-head"><div><h2>OpenWebUI history</h2><p>Open a saved answer to inspect its evidence citations.</p></div></div><div className="question-list">{questions.length === 0 ? <div className="empty-state"><strong>No saved research chats yet</strong>Ask after collecting at least one artifact.</div> : questions.map((item) => <button className={`question-row ${loadingQuestion?.id === item.id ? "loading" : ""}`} disabled={busy} aria-busy={loadingQuestion?.id === item.id} onClick={() => onOpen(item.id)} key={item.id}><span><strong>{item.question_text}</strong><small>{loadingQuestion?.id === item.id ? "Loading answer…" : `${formatTime(item.created_at)} · OpenWebUI`}</small></span>{loadingQuestion?.id === item.id ? <span className="question-row-spinner" aria-hidden="true"/> : <Status value={item.status}/>}</button>)}</div></section><section className="panel answer-panel" aria-busy={Boolean(loadingQuestion)}><div className="panel-head"><div><h2>Answer</h2><p>Loaded from your OpenWebUI research history.</p></div></div>{loadingQuestion ? <div className="answer-loading" role="status" aria-live="polite"><span className="answer-loading-spinner" aria-hidden="true"/><div><strong>Loading the saved answer</strong><p>{loadingQuestion.text}</p><small>The answer and its evidence citations will appear here as soon as they are ready.</small></div></div> : pending ? <div className="answer-loading" role="status" aria-live="polite"><span className="answer-loading-spinner" aria-hidden="true"/><div><strong>Researching your evidence</strong><p>{pending.questionText}</p><small>You can continue using the rest of the app while OpenWebUI prepares this answer.</small></div></div> : active?.answer ? <div className="answer-body"><p className="answer-text">{active.answer.answer_text}</p><div className="section-kicker">Citations</div>{active.citations.map((citation) => <div className="evidence-quote" key={`${citation.evidence_item_id}-${citation.ordinal}`}><p><strong>[{citation.ordinal}]</strong> {citation.excerpt || citation.claim_text || "Supporting evidence"}</p><span>{citation.artifact_title || "Source artifact"}{citation.canonical_url ? <> · <a href={citation.canonical_url} target="_blank" rel="noreferrer">Open source ↗</a></> : null}</span></div>)}</div> : <div className="empty-state"><strong>Select or ask a question</strong>The OpenWebUI answer and its citations will appear here.</div>}</section></div></>;
}

function WorkspaceDialog({ busy, guided = false, onSubmit }: { busy: boolean; guided?: boolean; onSubmit: (name: string) => void }) {
  const [name, setName] = useState("Suncoast Research");
  return <div className="modal-layer"><section className="research-dialog modal-open" role="dialog" aria-modal="true" aria-label="Create research workspace"><div className="modal-head"><div><h2>Create your research workspace</h2><p>This private workspace owns projects, tasks, evidence, and answers.</p></div></div><form className="form-body" onSubmit={(event) => { event.preventDefault(); if (name.trim()) onSubmit(name.trim()); }}>{guided ? <GuidedFormHint>Create this workspace. The tutorial will save every later record inside it.</GuidedFormHint> : null}<div className="form-row"><label htmlFor="workspace-name">WORKSPACE NAME</label><input id="workspace-name" className="form-control" value={name} onChange={(event) => setName(event.target.value)} required autoFocus/></div><div className="form-actions"><button className="button primary" disabled={busy}>{busy ? "Creating…" : "Create workspace"}</button></div></form></section></div>;
}

function ProjectDialog({ busy, guided = false, guidedName, onClose, onSubmit }: { busy: boolean; guided?: boolean; guidedName?: string; onClose: () => void; onSubmit: (input: { name: string; description?: string; researchQuestion?: string }) => void }) {
  const [name, setName] = useState(guided ? guidedName ?? createGuidedProjectName() : "");
  const [description, setDescription] = useState(guided ? GUIDED_PROJECT.description : "");
  const [researchQuestion, setResearchQuestion] = useState(guided ? GUIDED_PROJECT.researchQuestion : "");
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="research-dialog modal-open" role="dialog" aria-modal="true" aria-label="Create research project"><div className="modal-head"><div><h2>Start a research project</h2><p>Define the decision or market question this project should support.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><form className="form-body" onSubmit={(event) => { event.preventDefault(); if (name.trim()) onSubmit({ name: name.trim(), description: description.trim() || undefined, researchQuestion: researchQuestion.trim() || undefined }); }}>{guided ? <GuidedFormHint>These example values keep the first project narrow and decision-oriented. You can edit them, but the supplied sample makes the rest of the tutorial predictable.</GuidedFormHint> : null}<div className="form-row"><label htmlFor="project-name-live">PROJECT NAME</label><input id="project-name-live" className="form-control" value={name} onChange={(event) => setName(event.target.value)} placeholder="App opportunity scout" required autoFocus/></div><div className="form-row"><label htmlFor="project-description-live">DESCRIPTION</label><textarea id="project-description-live" className="form-control" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Find repeated product pain and unmet demand."/></div><div className="form-row"><label htmlFor="project-question-live">PRIMARY RESEARCH QUESTION</label><textarea id="project-question-live" className="form-control" value={researchQuestion} onChange={(event) => setResearchQuestion(event.target.value)} placeholder="Where are users showing repeated pain, active workarounds, and willingness to pay?"/></div><div className="form-actions"><button type="button" className="button subtle" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}><Icon name="plus"/>{busy ? "Creating…" : "Create project"}</button></div></form></section></div>;
}

function ProjectDeletionDialog({ project, impact, busy, onClose, onConfirm }: { project: Project; impact: ProjectDeletionImpact; busy: boolean; onClose: () => void; onConfirm: (confirmation: string) => void }) {
  const [confirmation, setConfirmation] = useState("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const confirmed = confirmation === project.name;
  const copyProjectName = async () => {
    try {
      await navigator.clipboard.writeText(project.name);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  };
  const impactItems = [
    ["Collection tasks", impact.task_count],
    ["Collection runs", impact.run_count],
    ["Artifacts", impact.artifact_count],
    ["Evidence items", impact.evidence_count],
    ["Observations", impact.observation_count],
    ["Findings", impact.finding_count],
    ["Research answers", impact.question_count],
    ["Investigations", impact.investigation_count],
    ["Continuous programs", impact.program_count],
    ["Policy rules", impact.policy_rule_count],
  ] as const;
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}><section className="research-dialog modal-open delete-project-dialog" role="dialog" aria-modal="true" aria-label={`Delete ${project.name}`}><div className="modal-head"><div><h2>Permanently delete this project?</h2><p>This removes the project and all of its database records. This action cannot be undone.</p></div><button className="icon-button" disabled={busy} onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><form className="form-body" onSubmit={(event) => { event.preventDefault(); if (confirmed && !busy) onConfirm(confirmation); }}><div className="deletion-impact" aria-label="Deletion impact">{impactItems.map(([label, count]) => <span key={label}><strong>{formatCount(count)}</strong><small>{label}</small></span>)}</div>{impact.external_object_count > 0 ? <div className="deletion-note"><strong>{formatCount(impact.external_object_count)} external objects will be retained.</strong><span>The database references are deleted, but object storage cleanup stays separate so this action cannot silently remove external data.</span></div> : null}<div className="form-row deletion-confirmation"><label htmlFor="project-delete-confirmation">PROJECT NAME TO CONFIRM</label><div className="deletion-confirmation-value"><code>{project.name}</code><button type="button" className="button compact deletion-copy-button" onClick={copyProjectName} disabled={busy}>{copyStatus === "copied" ? "Copied" : "Copy name"}</button></div><input id="project-delete-confirmation" className={`form-control deletion-confirmation-input${confirmed ? " matched" : ""}`} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} aria-describedby="project-delete-confirmation-status" aria-invalid={confirmation.length > 0 && !confirmed} autoComplete="off" autoFocus/><small id="project-delete-confirmation-status" className={`deletion-confirmation-status${confirmed ? " matched" : ""}`} role="status" aria-live="polite">{confirmed ? "Project name matches. Permanent deletion is enabled." : copyStatus === "failed" ? "Copy was unavailable. Type the exact project name to continue." : copyStatus === "copied" ? "Project name copied. Paste it into the confirmation field." : "Copy and paste or type the exact project name to continue."}</small></div><div className="form-actions"><button type="button" className="button subtle" disabled={busy} onClick={onClose}>Cancel</button><button className={`button danger deletion-confirm-button${confirmed ? " ready" : ""}`} disabled={!confirmed || busy}>{busy ? "Deleting…" : "Delete permanently"}</button></div></form></section></div>;
}

function PublicApiFields({ value, onChange, idPrefix = "api" }: { value: PublicApiFormState; onChange: (value: PublicApiFormState) => void; idPrefix?: string }) {
  const set = <K extends keyof PublicApiFormState>(key: K, next: PublicApiFormState[K]) => onChange({ ...value, [key]: next });
  const authEnabled = value.authType !== "none";
  return <div className="api-source-editor"><section className="api-config-section"><div className="api-config-heading"><strong>Request</strong><span>Where to call and how to construct the request.</span></div><div className="form-row"><label htmlFor={`${idPrefix}-endpoint`}>API ENDPOINT URL</label><input id={`${idPrefix}-endpoint`} className="form-control" type="url" value={value.endpoint} onChange={(event) => set("endpoint", event.target.value)} placeholder="https://api.example.com/v1/records" required/></div><div className="form-split"><div className="form-row"><label htmlFor={`${idPrefix}-protocol`}>PROTOCOL</label><select id={`${idPrefix}-protocol`} className="form-control" value={value.protocol} onChange={(event) => set("protocol", event.target.value as PublicApiFormState["protocol"])}><option value="rest">REST</option><option value="graphql">GraphQL</option></select></div><div className="form-row"><label htmlFor={`${idPrefix}-method`}>HTTP METHOD</label><select id={`${idPrefix}-method`} className="form-control" value={value.protocol === "graphql" ? "POST" : value.method} disabled={value.protocol === "graphql"} onChange={(event) => set("method", event.target.value as PublicApiFormState["method"])}><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option></select></div></div><div className="form-split"><JsonTextField id={`${idPrefix}-query-parameters`} label="QUERY PARAMETERS — JSON" value={value.queryParameters} onChange={(next) => set("queryParameters", next)}/><JsonTextField id={`${idPrefix}-headers`} label="PUBLIC HEADERS — JSON" value={value.headers} onChange={(next) => set("headers", next)}/></div>{value.protocol === "graphql" ? <><div className="form-row"><label htmlFor={`${idPrefix}-graphql-query`}>GRAPHQL QUERY OR MUTATION</label><textarea id={`${idPrefix}-graphql-query`} className="form-control code-input" value={value.graphQlQuery} onChange={(event) => set("graphQlQuery", event.target.value)} placeholder="query Records($limit: Int!) { records(limit: $limit) { id title body } }" required/></div><JsonTextField id={`${idPrefix}-variables`} label="GRAPHQL VARIABLES — JSON" value={value.variables} onChange={(next) => set("variables", next)}/></> : value.method !== "GET" ? <JsonTextField id={`${idPrefix}-request-body`} label="REQUEST BODY — JSON" value={value.requestBody} onChange={(next) => set("requestBody", next)}/> : null}</section><details className="api-config-section" open={authEnabled}><summary>Authentication</summary><p>Secrets are never stored in this task. Reference a flat Vault secret whose single key is <strong>value</strong>.</p><div className="form-row"><label htmlFor={`${idPrefix}-auth-type`}>AUTHENTICATION</label><select id={`${idPrefix}-auth-type`} className="form-control" value={value.authType} onChange={(event) => set("authType", event.target.value as PublicApiFormState["authType"])}><option value="none">None</option><option value="bearer">Bearer token</option><option value="api-key">API key</option><option value="basic">Basic username and password</option><option value="oauth2-client-credentials">OAuth 2 client credentials</option></select></div>{authEnabled ? <div className="form-row"><label htmlFor={`${idPrefix}-credential-ref`}>VAULT SECRET PATH</label><input id={`${idPrefix}-credential-ref`} className="form-control" value={value.credentialRef} onChange={(event) => set("credentialRef", event.target.value)} placeholder="secret/research-api-example-token" required/><small>Use a flat path such as secret/research-api-example-token with one key named value.</small></div> : null}{value.authType === "api-key" ? <div className="form-split"><div className="form-row"><label htmlFor={`${idPrefix}-api-key-name`}>HEADER OR PARAMETER NAME</label><input id={`${idPrefix}-api-key-name`} className="form-control" value={value.apiKeyName} onChange={(event) => set("apiKeyName", event.target.value)} required/></div><div className="form-row"><label htmlFor={`${idPrefix}-api-key-location`}>SEND API KEY IN</label><select id={`${idPrefix}-api-key-location`} className="form-control" value={value.apiKeyLocation} onChange={(event) => set("apiKeyLocation", event.target.value as PublicApiFormState["apiKeyLocation"])}><option value="header">Header</option><option value="query">Query parameter</option></select></div></div> : null}{value.authType === "basic" ? <div className="form-row"><label htmlFor={`${idPrefix}-basic-username`}>ACCOUNT USERNAME</label><input id={`${idPrefix}-basic-username`} className="form-control" value={value.basicUsername} onChange={(event) => set("basicUsername", event.target.value)} required/><small>The Vault secret value supplies the password.</small></div> : null}{value.authType === "oauth2-client-credentials" ? <><div className="form-row"><label htmlFor={`${idPrefix}-oauth-token-url`}>TOKEN ENDPOINT URL</label><input id={`${idPrefix}-oauth-token-url`} className="form-control" type="url" value={value.oauthTokenUrl} onChange={(event) => set("oauthTokenUrl", event.target.value)} required/></div><div className="form-split"><TextField id={`${idPrefix}-oauth-client-id`} label="CLIENT ID" value={value.oauthClientId} onChange={(next) => set("oauthClientId", next)}/><TextField id={`${idPrefix}-oauth-scopes`} label="SCOPES — SPACE SEPARATED" value={value.oauthScopes} onChange={(next) => set("oauthScopes", next)}/><TextField id={`${idPrefix}-oauth-audience`} label="AUDIENCE — OPTIONAL" value={value.oauthAudience} onChange={(next) => set("oauthAudience", next)}/></div><small>The Vault secret value supplies the client secret.</small></> : null}</details><details className="api-config-section" open><summary>Response mapping and schema</summary><p>Map each returned record into a research artifact. Paths use dot notation, such as data.items or attributes.title.</p><div className="form-row"><label htmlFor={`${idPrefix}-records-path`}>RECORDS ARRAY PATH</label><input id={`${idPrefix}-records-path`} className="form-control" value={value.recordsPath} onChange={(event) => set("recordsPath", event.target.value)} placeholder="data.items — leave blank when the response itself is an array"/></div><div className="form-split api-mapping-grid"><TextField id={`${idPrefix}-id-path`} label="ID PATH" value={value.idPath} onChange={(next) => set("idPath", next)}/><TextField id={`${idPrefix}-title-path`} label="TITLE PATH" value={value.titlePath} onChange={(next) => set("titlePath", next)}/><TextField id={`${idPrefix}-url-path`} label="URL PATH" value={value.urlPath} onChange={(next) => set("urlPath", next)}/><TextField id={`${idPrefix}-content-path`} label="CONTENT PATH" value={value.contentPath} onChange={(next) => set("contentPath", next)}/><TextField id={`${idPrefix}-published-path`} label="PUBLISHED DATE PATH" value={value.publishedAtPath} onChange={(next) => set("publishedAtPath", next)}/></div><div className="form-row"><label htmlFor={`${idPrefix}-schema`}>OPTIONAL RESPONSE JSON SCHEMA</label><textarea id={`${idPrefix}-schema`} className="form-control code-input" value={value.responseSchema} onChange={(event) => set("responseSchema", event.target.value)} placeholder={'{"type":"object","required":["id","title"]}'}/></div></details><details className="api-config-section"><summary>Pagination and rate limits</summary><div className="form-split"><div className="form-row"><label htmlFor={`${idPrefix}-pagination-type`}>PAGINATION</label><select id={`${idPrefix}-pagination-type`} className="form-control" value={value.paginationType} onChange={(event) => set("paginationType", event.target.value as PublicApiFormState["paginationType"])}><option value="none">None</option><option value="page">Page number</option><option value="offset">Offset</option><option value="cursor">Cursor</option></select></div><TextField id={`${idPrefix}-page-size`} label="PAGE SIZE" value={value.pageSize} onChange={(next) => set("pageSize", next)} type="number"/><TextField id={`${idPrefix}-max-pages`} label="MAX PAGES PER RUN" value={value.maxPages} onChange={(next) => set("maxPages", next)} type="number"/><TextField id={`${idPrefix}-delay`} label="DELAY BETWEEN PAGES — MS" value={value.delayMs} onChange={(next) => set("delayMs", next)} type="number"/></div>{value.paginationType === "page" || value.paginationType === "offset" ? <div className="form-split"><TextField id={`${idPrefix}-page-param`} label={value.paginationType === "page" ? "PAGE PARAMETER" : "OFFSET PARAMETER"} value={value.pageParameter} onChange={(next) => set("pageParameter", next)}/><TextField id={`${idPrefix}-size-param`} label="PAGE SIZE PARAMETER" value={value.pageSizeParameter} onChange={(next) => set("pageSizeParameter", next)}/></div> : value.paginationType === "cursor" ? <div className="form-split"><TextField id={`${idPrefix}-cursor-param`} label="CURSOR PARAMETER" value={value.cursorParameter} onChange={(next) => set("cursorParameter", next)}/><TextField id={`${idPrefix}-next-cursor`} label="NEXT CURSOR RESPONSE PATH" value={value.nextCursorPath} onChange={(next) => set("nextCursorPath", next)}/></div> : null}</details></div>;
}

function TextField({ id, label, value, onChange, type = "text" }: { id: string; label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return <div className="form-row"><label htmlFor={id}>{label}</label><input id={id} type={type} className="form-control" value={value} min={type === "number" ? 0 : undefined} onChange={(event) => onChange(event.target.value)}/></div>;
}

function JsonTextField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return <div className="form-row"><label htmlFor={id}>{label}</label><textarea id={id} className="form-control code-input compact" value={value} onChange={(event) => onChange(event.target.value)}/></div>;
}

function PublicApiResponseFormatFields({ value, onChange, idPrefix }: { value: PublicApiFormState; onChange: (value: PublicApiFormState) => void; idPrefix: string }) {
  return <section className="api-config-section"><div className="api-config-heading"><strong>Response format</strong><span>JSON and XML can be mapped into records; plain text is stored as one source artifact.</span></div><div className="form-row"><label htmlFor={`${idPrefix}-response-format`}>RESPONSE FORMAT</label><select id={`${idPrefix}-response-format`} className="form-control" value={value.protocol === "graphql" ? "json" : value.responseFormat} disabled={value.protocol === "graphql"} onChange={(event) => onChange({ ...value, responseFormat: event.target.value as PublicApiFormState["responseFormat"] })}><option value="auto">Detect from response</option><option value="json">JSON</option><option value="xml">XML</option><option value="text">Plain text / unstructured</option></select></div>{value.responseFormat === "xml" ? <small>XML elements and attributes become a normalized object, then use the same dot-path mapping below.</small> : value.responseFormat === "text" ? <small>Record mapping and JSON schema are ignored for plain-text responses.</small> : null}</section>;
}

function AuthenticationFields({ value, onChange, idPrefix }: { value: AuthFormState; onChange: (value: AuthFormState) => void; idPrefix: string }) {
  const set = <K extends keyof AuthFormState>(key: K, next: AuthFormState[K]) => onChange({ ...value, [key]: next });
  return <details className="api-config-section" open={value.authType !== "none"}><summary>Authentication</summary><p>Reference a flat Vault path with one key named <strong>value</strong>. The secret itself never enters the task.</p><div className="form-row"><label htmlFor={`${idPrefix}-auth-type`}>AUTHENTICATION</label><select id={`${idPrefix}-auth-type`} className="form-control" value={value.authType} onChange={(event) => set("authType", event.target.value as AuthFormState["authType"])}><option value="none">None</option><option value="bearer">Bearer token</option><option value="api-key">API key</option><option value="basic">Basic username and password</option><option value="oauth2-client-credentials">OAuth 2 client credentials</option></select></div>{value.authType !== "none" ? <TextField id={`${idPrefix}-credential`} label="VAULT SECRET PATH" value={value.credentialRef} onChange={(next) => set("credentialRef", next)}/> : null}{value.authType === "api-key" ? <div className="form-split"><TextField id={`${idPrefix}-key-name`} label="HEADER OR PARAMETER NAME" value={value.apiKeyName} onChange={(next) => set("apiKeyName", next)}/><div className="form-row"><label htmlFor={`${idPrefix}-key-location`}>SEND API KEY IN</label><select id={`${idPrefix}-key-location`} className="form-control" value={value.apiKeyLocation} onChange={(event) => set("apiKeyLocation", event.target.value as AuthFormState["apiKeyLocation"])}><option value="header">Header</option><option value="query">Query parameter</option></select></div></div> : null}{value.authType === "basic" ? <TextField id={`${idPrefix}-username`} label="USERNAME" value={value.basicUsername} onChange={(next) => set("basicUsername", next)}/> : null}{value.authType === "oauth2-client-credentials" ? <><TextField id={`${idPrefix}-token-url`} label="TOKEN ENDPOINT URL" value={value.oauthTokenUrl} onChange={(next) => set("oauthTokenUrl", next)}/><div className="form-split"><TextField id={`${idPrefix}-client-id`} label="CLIENT ID" value={value.oauthClientId} onChange={(next) => set("oauthClientId", next)}/><TextField id={`${idPrefix}-scopes`} label="SCOPES" value={value.oauthScopes} onChange={(next) => set("oauthScopes", next)}/><TextField id={`${idPrefix}-audience`} label="AUDIENCE — OPTIONAL" value={value.oauthAudience} onChange={(next) => set("oauthAudience", next)}/></div></> : null}</details>;
}

function WebsiteFields({ value, onChange, idPrefix }: { value: WebsiteFormState; onChange: (value: WebsiteFormState) => void; idPrefix: string }) {
  return <div className="api-source-editor"><section className="api-config-section"><div className="api-config-heading"><strong>Website requests</strong><span>Collect up to 50 public or authenticated pages per run.</span></div><div className="form-row"><label htmlFor={`${idPrefix}-urls`}>WEBSITE URLS — ONE PER LINE</label><textarea id={`${idPrefix}-urls`} className="form-control task-input" value={value.urls} onChange={(event) => onChange({ ...value, urls: event.target.value })} placeholder="https://example.com/research" required/></div><JsonTextField id={`${idPrefix}-headers`} label="PUBLIC HEADERS — JSON" value={value.headers} onChange={(headers) => onChange({ ...value, headers })}/></section><AuthenticationFields value={value.auth} onChange={(auth) => onChange({ ...value, auth })} idPrefix={`${idPrefix}-auth`}/></div>;
}

function VideoFields({ value, onChange, idPrefix }: { value: VideoFormState; onChange: (value: VideoFormState) => void; idPrefix: string }) {
  return <div className="api-source-editor"><section className="api-config-section"><div className="api-config-heading"><strong>Video and transcript</strong><span>Keep the original video URL linked to a transcript that becomes searchable evidence.</span></div><TextField id={`${idPrefix}-url`} label="VIDEO OR AUDIO URL" value={value.videoUrl} onChange={(videoUrl) => onChange({ ...value, videoUrl })}/><TextField id={`${idPrefix}-title`} label="TITLE — OPTIONAL" value={value.title} onChange={(title) => onChange({ ...value, title })}/><div className="form-split"><div className="form-row"><label htmlFor={`${idPrefix}-mode`}>TRANSCRIPT SOURCE</label><select id={`${idPrefix}-mode`} className="form-control" value={value.transcriptMode} onChange={(event) => onChange({ ...value, transcriptMode: event.target.value as VideoFormState["transcriptMode"] })}><option value="provided">Paste an existing transcript</option><option value="transcript-url">Fetch a transcript URL</option><option value="transcription-api">Send video URL to a transcription API</option><option value="openwebui">OpenWebUI speech-to-text</option></select></div><TextField id={`${idPrefix}-language`} label="LANGUAGE HINT — OPTIONAL" value={value.language} onChange={(language) => onChange({ ...value, language })}/></div>{value.transcriptMode === "provided" ? <div className="form-row"><label htmlFor={`${idPrefix}-transcript`}>TRANSCRIPT</label><textarea id={`${idPrefix}-transcript`} className="form-control task-input" value={value.transcript} onChange={(event) => onChange({ ...value, transcript: event.target.value })} required/></div> : value.transcriptMode === "transcript-url" ? <TextField id={`${idPrefix}-transcript-url`} label="TRANSCRIPT URL — TEXT, VTT, SRT, JSON, OR XML" value={value.transcriptUrl} onChange={(transcriptUrl) => onChange({ ...value, transcriptUrl })}/> : value.transcriptMode === "transcription-api" ? <><TextField id={`${idPrefix}-endpoint`} label="TRANSCRIPTION API ENDPOINT" value={value.transcriptEndpoint} onChange={(transcriptEndpoint) => onChange({ ...value, transcriptEndpoint })}/><JsonTextField id={`${idPrefix}-headers`} label="PUBLIC HEADERS — JSON" value={value.headers} onChange={(headers) => onChange({ ...value, headers })}/></> : <div className="guided-form-hint">OpenWebUI downloads and uploads the media with the signed-in user’s identity. Use a direct audio or video file URL; a YouTube page URL should use a URL-capable transcription API instead.</div>}{value.transcriptMode === "transcript-url" || value.transcriptMode === "transcription-api" ? <div className="form-split"><div className="form-row"><label htmlFor={`${idPrefix}-format`}>TRANSCRIPT RESPONSE</label><select id={`${idPrefix}-format`} className="form-control" value={value.transcriptResponseFormat} onChange={(event) => onChange({ ...value, transcriptResponseFormat: event.target.value as VideoFormState["transcriptResponseFormat"] })}><option value="auto">Detect automatically</option><option value="json">JSON</option><option value="xml">XML</option><option value="text">Plain text / VTT / SRT</option></select></div>{value.transcriptResponseFormat !== "text" ? <TextField id={`${idPrefix}-path`} label="TRANSCRIPT TEXT PATH" value={value.transcriptTextPath} onChange={(transcriptTextPath) => onChange({ ...value, transcriptTextPath })}/> : null}</div> : null}{value.transcriptMode === "transcription-api" ? <AuthenticationFields value={value.auth} onChange={(auth) => onChange({ ...value, auth })} idPrefix={`${idPrefix}-auth`}/> : null}</section></div>;
}

function AiExtractionFields({ value, onChange, idPrefix, sourceType }: { sourceType: string; value: AiExtractionFormState; onChange: (value: AiExtractionFormState) => void; idPrefix: string }) {
  return <details className="api-config-section ai-extraction-section" open={value.enabled}>
    <summary>OpenWebUI AI extraction <span>{!value.enabled ? "Optional" : value.profile === "review-v1" ? "Review analysis" : "Enabled"}</span></summary>
    <label className="checkbox-row ai-extraction-toggle">
      <input type="checkbox" checked={value.enabled} onChange={(event) => onChange({ ...value, enabled: event.target.checked })}/>
      <span>Send each collected result to OpenWebUI for configurable extraction</span>
    </label>
    {value.enabled ? <>
      <div className="form-row">
        <label htmlFor={`${idPrefix}-profile`}>EXTRACTION METHOD</label>
        <select id={`${idPrefix}-profile`} className="form-control" value={value.profile} onChange={(event) => onChange({ ...value, profile: event.target.value as AiExtractionFormState["profile"] })}>
          <option value="custom">Custom prompt</option>
          <option value="review-v1">Review analysis</option>
        </select>
      </div>
      {value.profile === "review-v1" ? <>
        <p>Use one review per result. Signal looks for the problem, workaround, outcome, reasons, and an exact quote. It checks whether the reviewer reports paying and what they paid for.</p>
        {isAppleReview(sourceType, value) && <div className="form-row">
          <label htmlFor={`${idPrefix}-track-id`}>APP STORE ID — OPTIONAL</label>
          <input id={`${idPrefix}-track-id`} className="form-control" inputMode="numeric" pattern="[0-9]{1,20}" title="Enter 1 to 20 digits" value={value.trackId} onChange={(event) => onChange({ ...value, trackId: event.target.value })}/>
          <small>Collect reviews only. Enter the numeric ID from the app’s URL to select one app, or leave it blank to search by name.</small>
        </div>}
      </> : <>
        <div className="form-row">
          <label htmlFor={`${idPrefix}-prompt`}>EXTRACTION PROMPT</label>
          <textarea id={`${idPrefix}-prompt`} className="form-control task-input ai-prompt-input" value={value.prompt} onChange={(event) => onChange({ ...value, prompt: event.target.value })} placeholder="Extract the customer problem, requested capabilities, affected users, supporting quotes, and urgency." required/>
          <small>Describe only the information that should continue through the research pipeline.</small>
        </div>
        <div className="form-row">
          <label htmlFor={`${idPrefix}-format`}>OUTPUT FORMAT</label>
          <select id={`${idPrefix}-format`} className="form-control" value={value.outputFormat} onChange={(event) => onChange({ ...value, outputFormat: event.target.value as AiExtractionFormState["outputFormat"] })}>
            <option value="text">Extracted text</option>
            <option value="json">Structured JSON</option>
          </select>
        </div>
        {value.outputFormat === "json" ? <JsonTextField id={`${idPrefix}-schema`} label="OPTIONAL OUTPUT JSON SCHEMA" value={value.jsonSchema} onChange={(jsonSchema) => onChange({ ...value, jsonSchema })}/> : null}
      </>}
      <div className="ai-pipeline-note">
        <strong>Downstream processing uses this result</strong>
        <span>Changes apply to newly processed results. Rerunning a task skips unchanged reviews. To analyze previous reviews, collect them in a new project.</span>
        <span>The raw source remains unchanged for provenance. Concepts, observations, summaries, findings, embeddings, and investigations started from this evidence use the processed result.</span>
      </div>
    </> : <p>Enable review analysis or use a custom prompt to filter, summarize, or reshape each result before processing.</p>}
  </details>;
}

function websiteFormFromTask(task: ResearchTask): WebsiteFormState {
  const configuration = task.connection_configuration as Record<string, unknown>;
  const definition = task.query_definition as Record<string, unknown>;
  return { urls: Array.isArray(definition?.urls) ? definition.urls.filter((item): item is string => typeof item === "string").join("\n") : task.query_text ?? "", headers: configuration?.headers && typeof configuration.headers === "object" ? JSON.stringify(configuration.headers, null, 2) : "{}", auth: authFromTask(task) };
}

function videoFormFromTask(task: ResearchTask): VideoFormState {
  const configuration = task.connection_configuration as Record<string, unknown>;
  const definition = task.query_definition as Record<string, unknown>;
  return { ...defaultVideoForm, videoUrl: String(configuration?.video_url ?? task.query_text ?? ""), title: String(definition?.title ?? ""), transcriptMode: ["transcript-url", "transcription-api", "openwebui"].includes(String(configuration?.transcript_mode)) ? String(configuration.transcript_mode) as VideoFormState["transcriptMode"] : "provided", transcript: String(definition?.transcript ?? ""), transcriptUrl: String(definition?.transcript_url ?? ""), transcriptEndpoint: String(configuration?.transcript_endpoint ?? ""), transcriptResponseFormat: ["json", "xml", "text"].includes(String(definition?.transcript_response_format)) ? String(definition.transcript_response_format) as "json" | "xml" | "text" : "auto", transcriptTextPath: String(definition?.transcript_text_path ?? "text"), language: String(definition?.language ?? ""), headers: configuration?.headers && typeof configuration.headers === "object" ? JSON.stringify(configuration.headers, null, 2) : "{}", auth: authFromTask(task) };
}

function TaskDialog({ sourceTypes, busy, guided = false, onClose, onSubmit }: { sourceTypes: SourceType[]; busy: boolean; guided?: boolean; onClose: () => void; onSubmit: (input: TaskFormInput) => void }) {
  const [name, setName] = useState(guided ? GUIDED_TASK.name : "");
  const [sourceTypeKey, setSourceTypeKey] = useState(sourceTypes.find((source) => source.source_type_key === "manual-note")?.source_type_key || sourceTypes[0]?.source_type_key || "manual-note");
  const [value, setValue] = useState(guided ? GUIDED_TASK.value : "");
  const [scheduleType, setScheduleType] = useState("manual");
  const [scheduleExpression, setScheduleExpression] = useState("6h");
  const [runNow, setRunNow] = useState(true);
  const [apiForm, setApiForm] = useState(defaultPublicApiForm);
  const [websiteForm, setWebsiteForm] = useState(defaultWebsiteForm);
  const [videoForm, setVideoForm] = useState(defaultVideoForm);
  const [aiForm, setAiForm] = useState(defaultAiExtractionForm);
  const pinnedApp = isAppleReview(sourceTypeKey, aiForm) && Boolean(aiForm.trackId.trim());
  const [formError, setFormError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault(); setFormError("");
    try {
      if (!name.trim()) return;
      const query = (fields: JsonObject) => taskQueryDefinition(sourceTypeKey, aiForm, fields);
      if (sourceTypeKey === "public-api") {
        const api = publicApiPayload(apiForm);
        onSubmit({ name: name.trim(), sourceTypeKey, value: apiForm.endpoint.trim(), scheduleType, scheduleExpression: scheduleExpression.trim(), runNow, ...api, queryDefinition: query(api.queryDefinition) }); return;
      }
      if (sourceTypeKey === "public-web") {
        const urls = websiteForm.urls.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
        if (urls.length === 0) throw new Error("Enter at least one website URL.");
        const authentication = authPayload(websiteForm.auth);
        onSubmit({ name: name.trim(), sourceTypeKey, value: urls[0]!, scheduleType, scheduleExpression: scheduleExpression.trim(), runNow, credentialRef: authentication.credentialRef, configuration: { url: urls[0]!, headers: parseJsonObject(websiteForm.headers, "Website headers"), auth: authentication.auth }, queryText: urls[0]!, queryDefinition: query({ title: name.trim(), urls }) }); return;
      }
      if (sourceTypeKey === "public-video") {
        if (!videoForm.videoUrl.trim()) throw new Error("Enter a video or audio URL.");
        const authentication = videoForm.transcriptMode === "transcription-api" ? authPayload(videoForm.auth) : { credentialRef: null, auth: { type: "none" } as JsonObject };
        onSubmit({ name: name.trim(), sourceTypeKey, value: videoForm.videoUrl.trim(), scheduleType, scheduleExpression: scheduleExpression.trim(), runNow, credentialRef: authentication.credentialRef, configuration: { video_url: videoForm.videoUrl.trim(), transcript_mode: videoForm.transcriptMode, transcript_endpoint: videoForm.transcriptEndpoint.trim(), headers: parseJsonObject(videoForm.headers, "Transcription headers"), auth: authentication.auth }, queryText: videoForm.videoUrl.trim(), queryDefinition: query({ title: videoForm.title.trim() || name.trim(), transcript: videoForm.transcript, transcript_url: videoForm.transcriptUrl.trim(), transcript_response_format: videoForm.transcriptResponseFormat, transcript_text_path: videoForm.transcriptTextPath.trim(), language: videoForm.language.trim() }) }); return;
      }
      if (!value.trim() && !pinnedApp) return;
      onSubmit({ name: name.trim(), sourceTypeKey, value: value.trim(), scheduleType, scheduleExpression: scheduleExpression.trim(), runNow, credentialRef: null, configuration: {}, queryText: value.trim(), queryDefinition: query({ title: name.trim(), ...(sourceTypeKey === "manual-note" ? { content: value.trim() } : { query: value.trim() }) }) });
    } catch (caught) { setFormError(messageOf(caught)); }
  };
  const specialized = sourceTypeKey === "public-api" || sourceTypeKey === "public-web" || sourceTypeKey === "public-video";
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="research-dialog modal-open task-dialog" role="dialog" aria-modal="true" aria-label="Create collection task"><div className="modal-head"><div><h2>Create a collection task</h2><p>Configure text, websites, APIs, video transcripts, schedules, credentials, and optional AI extraction.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><form className="form-body" onSubmit={submit}>{guided ? <GuidedFormHint>Use this known sample and keep Run immediately selected so the guide can verify the result.</GuidedFormHint> : null}<TextField id="task-name" label="TASK NAME" value={name} onChange={setName}/><div className="form-row"><label htmlFor="task-source">SOURCE TYPE</label><select id="task-source" className="form-control" value={sourceTypeKey} onChange={(event) => { setSourceTypeKey(event.target.value); setFormError(""); }}>{sourceTypes.map((source) => <option value={source.source_type_key} key={source.source_type_key}>{source.name} · {source.source_type_key}</option>)}</select></div>{sourceTypeKey === "public-api" ? <><PublicApiFields value={apiForm} onChange={setApiForm}/><PublicApiResponseFormatFields value={apiForm} onChange={setApiForm} idPrefix="api"/></> : sourceTypeKey === "public-web" ? <WebsiteFields value={websiteForm} onChange={setWebsiteForm} idPrefix="web"/> : sourceTypeKey === "public-video" ? <VideoFields value={videoForm} onChange={setVideoForm} idPrefix="video"/> : <div className="form-row"><label htmlFor="task-input">{sourceTypeKey === "manual-note" ? "RESEARCH NOTE" : pinnedApp ? "SEARCH QUERY — IGNORED FOR A SPECIFIC APP" : "SEARCH QUERY"}</label><textarea id="task-input" className="form-control task-input" value={value} onChange={(event) => setValue(event.target.value)} disabled={pinnedApp} required={!pinnedApp}/></div>}<AiExtractionFields sourceType={sourceTypeKey} value={aiForm} onChange={setAiForm} idPrefix="task-ai"/>{formError ? <div className="inline-error" role="alert">{formError}</div> : null}<div className="form-split"><div className="form-row"><label htmlFor="task-schedule">SCHEDULE</label><select id="task-schedule" className="form-control" value={scheduleType} onChange={(event) => setScheduleType(event.target.value)}><option value="manual">Manual</option><option value="interval">Interval</option><option value="cron">Cron</option></select></div>{scheduleType !== "manual" ? <TextField id="task-expression" label={scheduleType === "interval" ? "INTERVAL" : "CRON EXPRESSION"} value={scheduleExpression} onChange={setScheduleExpression}/> : null}</div><label className="checkbox-row"><input type="checkbox" checked={runNow} onChange={(event) => setRunNow(event.target.checked)}/><span>Run this task immediately after creation</span></label><div className="form-actions"><button type="button" className="button subtle" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy || (!specialized && !pinnedApp && !value.trim())}><Icon name="plus"/>{busy ? "Creating…" : "Create task"}</button></div></form></section></div>;
}

function LegacyTaskDialog({ sourceTypes, busy, guided = false, onClose, onSubmit }: { sourceTypes: SourceType[]; busy: boolean; guided?: boolean; onClose: () => void; onSubmit: (input: TaskFormInput) => void }) {
  const [name, setName] = useState(guided ? GUIDED_TASK.name : "");
  const [sourceTypeKey, setSourceTypeKey] = useState(sourceTypes.find((source) => source.source_type_key === "manual-note")?.source_type_key || sourceTypes[0]?.source_type_key || "manual-note");
  const [value, setValue] = useState(guided ? GUIDED_TASK.value : "");
  const [scheduleType, setScheduleType] = useState("manual");
  const [scheduleExpression, setScheduleExpression] = useState("6h");
  const [runNow, setRunNow] = useState(true);
  const [apiForm, setApiForm] = useState<PublicApiFormState>(defaultPublicApiForm);
  const [formError, setFormError] = useState("");
  const manual = sourceTypeKey === "manual-note";
  const publicWeb = sourceTypeKey === "public-web";
  const publicApi = sourceTypeKey === "public-api";
  const submit = (event: FormEvent) => {
    event.preventDefault(); setFormError("");
    try {
      if (!name.trim()) return;
      if (publicApi) {
        const api = publicApiPayload(apiForm);
        onSubmit({ name: name.trim(), sourceTypeKey, value: apiForm.endpoint.trim(), scheduleType, scheduleExpression: scheduleExpression.trim(), runNow, ...api });
        return;
      }
      if (!value.trim()) return;
      const urls = value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
      onSubmit({
        name: name.trim(), sourceTypeKey, value: value.trim(), scheduleType, scheduleExpression: scheduleExpression.trim(), runNow,
        credentialRef: null, configuration: publicWeb ? { url: urls[0] } : {}, queryText: publicWeb ? urls[0]! : value.trim(),
        queryDefinition: manual ? { title: name.trim(), content: value.trim() } : publicWeb ? { title: name.trim(), urls } : { title: name.trim(), query: value.trim() },
      });
    } catch (caught) { setFormError(messageOf(caught)); }
  };
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="research-dialog modal-open task-dialog" role="dialog" aria-modal="true" aria-label="Create collection task"><div className="modal-head"><div><h2>Create a collection task</h2><p>Configure a note, website, supported search source, feed, or flexible REST/GraphQL API.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><form className="form-body" onSubmit={submit}>{guided ? <GuidedFormHint>This known sample contains pain, a workaround, requested features, and willingness to pay. Keep Run immediately selected so you can watch it become evidence.</GuidedFormHint> : null}<div className="form-row"><label htmlFor="task-name">TASK NAME</label><input id="task-name" className="form-control" value={name} onChange={(event) => setName(event.target.value)} placeholder="Product pain research" required autoFocus/></div><div className="form-row"><label htmlFor="task-source">SOURCE TYPE</label><select id="task-source" className="form-control" value={sourceTypeKey} onChange={(event) => { setSourceTypeKey(event.target.value); setFormError(""); }}>{sourceTypes.map((source) => <option value={source.source_type_key} key={source.source_type_key}>{source.name} · {source.source_type_key}</option>)}</select></div>{publicApi ? <PublicApiFields value={apiForm} onChange={setApiForm}/> : <div className="form-row"><label htmlFor="task-input">{manual ? "RESEARCH NOTE" : publicWeb ? "PUBLIC URLS — ONE PER LINE" : "SEARCH QUERY"}</label><textarea id="task-input" className="form-control task-input" value={value} onChange={(event) => setValue(event.target.value)} placeholder={manual ? "Paste real user feedback. Include phrases such as ‘broken’, ‘wish’, ‘would like’, ‘love’, or ‘workaround’ to exercise classification." : publicWeb ? "https://example.com/public-source" : "small business compliance tracking"} required/></div>}{formError ? <div className="inline-error" role="alert">{formError}</div> : null}<div className="form-split"><div className="form-row"><label htmlFor="task-schedule">SCHEDULE</label><select id="task-schedule" className="form-control" value={scheduleType} onChange={(event) => setScheduleType(event.target.value)}><option value="manual">Manual</option><option value="interval">Interval</option><option value="cron">Cron</option></select></div>{scheduleType !== "manual" ? <div className="form-row"><label htmlFor="task-expression">{scheduleType === "interval" ? "INTERVAL" : "CRON EXPRESSION"}</label><input id="task-expression" className="form-control" value={scheduleExpression} onChange={(event) => setScheduleExpression(event.target.value)} placeholder={scheduleType === "interval" ? "6h" : "0 8 * * *"} required/></div> : null}</div><label className="checkbox-row"><input type="checkbox" checked={runNow} onChange={(event) => setRunNow(event.target.checked)}/><span>Run this task immediately after creation</span></label><div className="form-actions"><button type="button" className="button subtle" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}><Icon name="plus"/>{busy ? "Creating…" : "Create task"}</button></div></form></section></div>;
}

function TaskEditorDialog({ task, busy, onClose, onSubmit }: { task: ResearchTask; busy: boolean; onClose: () => void; onSubmit: (input: TaskFormInput & { status: string }) => void }) {
  const definition = task.query_definition && typeof task.query_definition === "object" && !Array.isArray(task.query_definition) ? task.query_definition : {};
  const [name, setName] = useState(task.name);
  const [value, setValue] = useState(task.source_type_key === "manual-note" ? task.query_text ?? String(definition.content ?? "") : task.query_text ?? "");
  const [status, setStatus] = useState(task.status);
  const [scheduleType, setScheduleType] = useState(task.schedule_type);
  const [scheduleExpression, setScheduleExpression] = useState(task.schedule_expression ?? "6h");
  const [apiForm, setApiForm] = useState(() => publicApiFormFromTask(task));
  const [websiteForm, setWebsiteForm] = useState(() => websiteFormFromTask(task));
  const [videoForm, setVideoForm] = useState(() => videoFormFromTask(task));
  const [aiForm, setAiForm] = useState(() => aiExtractionFromDefinition(task.query_definition));
  const pinnedApp = isAppleReview(task.source_type_key, aiForm) && Boolean(aiForm.trackId.trim());
  const [formError, setFormError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault(); setFormError("");
    try {
      const query = (fields: JsonObject) => taskQueryDefinition(task.source_type_key, aiForm, { ...definition, ...fields });
      if (task.source_type_key === "public-api") {
        const api = publicApiPayload(apiForm);
        onSubmit({ name: name.trim(), sourceTypeKey: task.source_type_key, value: apiForm.endpoint.trim(), status, scheduleType, scheduleExpression: scheduleExpression.trim(), runNow: false, ...api, queryDefinition: query(api.queryDefinition) }); return;
      }
      if (task.source_type_key === "public-web") {
        const urls = websiteForm.urls.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
        if (urls.length === 0) throw new Error("Enter at least one website URL.");
        const authentication = authPayload(websiteForm.auth);
        onSubmit({ name: name.trim(), sourceTypeKey: task.source_type_key, value: urls[0]!, status, scheduleType, scheduleExpression: scheduleExpression.trim(), runNow: false, credentialRef: authentication.credentialRef, configuration: { url: urls[0]!, headers: parseJsonObject(websiteForm.headers, "Website headers"), auth: authentication.auth }, queryText: urls[0]!, queryDefinition: query({ title: name.trim(), urls }) }); return;
      }
      if (task.source_type_key === "public-video") {
        const authentication = videoForm.transcriptMode === "transcription-api" ? authPayload(videoForm.auth) : { credentialRef: null, auth: { type: "none" } as JsonObject };
        onSubmit({ name: name.trim(), sourceTypeKey: task.source_type_key, value: videoForm.videoUrl.trim(), status, scheduleType, scheduleExpression: scheduleExpression.trim(), runNow: false, credentialRef: authentication.credentialRef, configuration: { video_url: videoForm.videoUrl.trim(), transcript_mode: videoForm.transcriptMode, transcript_endpoint: videoForm.transcriptEndpoint.trim(), headers: parseJsonObject(videoForm.headers, "Transcription headers"), auth: authentication.auth }, queryText: videoForm.videoUrl.trim(), queryDefinition: query({ title: videoForm.title.trim() || name.trim(), transcript: videoForm.transcript, transcript_url: videoForm.transcriptUrl.trim(), transcript_response_format: videoForm.transcriptResponseFormat, transcript_text_path: videoForm.transcriptTextPath.trim(), language: videoForm.language.trim() }) }); return;
      }
      if (!value.trim() && !pinnedApp) return;
      onSubmit({ name: name.trim(), sourceTypeKey: task.source_type_key, value: value.trim(), status, scheduleType, scheduleExpression: scheduleExpression.trim(), runNow: false, credentialRef: null, configuration: task.connection_configuration && typeof task.connection_configuration === "object" && !Array.isArray(task.connection_configuration) ? task.connection_configuration : {}, queryText: value.trim(), queryDefinition: query({ ...(task.source_type_key === "manual-note" ? { content: value.trim() } : { query: value.trim() }) }) });
    } catch (caught) { setFormError(messageOf(caught)); }
  };
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}><section className="research-dialog modal-open task-dialog" role="dialog" aria-modal="true" aria-label={`Edit ${task.name}`}><div className="modal-head"><div><h2>Edit collection task</h2><p>The source type stays fixed so historical evidence keeps the same provenance.</p></div><button className="icon-button" disabled={busy} onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><form className="form-body" onSubmit={submit}><div className="form-split"><TextField id="task-edit-name" label="TASK NAME" value={name} onChange={setName}/><div className="form-row"><label htmlFor="task-edit-status">STATUS</label><select id="task-edit-status" className="form-control" value={status} onChange={(event) => setStatus(event.target.value)}><option value="active">Active</option><option value="paused">Paused</option><option value="draft">Draft</option><option value="archived">Archived</option></select></div></div>{task.source_type_key === "public-api" ? <><PublicApiFields value={apiForm} onChange={setApiForm} idPrefix="api-edit"/><PublicApiResponseFormatFields value={apiForm} onChange={setApiForm} idPrefix="api-edit"/></> : task.source_type_key === "public-web" ? <WebsiteFields value={websiteForm} onChange={setWebsiteForm} idPrefix="web-edit"/> : task.source_type_key === "public-video" ? <VideoFields value={videoForm} onChange={setVideoForm} idPrefix="video-edit"/> : <div className="form-row"><label htmlFor="task-edit-input">{task.source_type_key === "manual-note" ? "RESEARCH NOTE" : pinnedApp ? "SEARCH QUERY — IGNORED FOR A SPECIFIC APP" : "SEARCH QUERY"}</label><textarea id="task-edit-input" className="form-control task-input" value={value} onChange={(event) => setValue(event.target.value)} disabled={pinnedApp} required={!pinnedApp}/></div>}<AiExtractionFields sourceType={task.source_type_key} value={aiForm} onChange={setAiForm} idPrefix="task-edit-ai"/>{formError ? <div className="inline-error" role="alert">{formError}</div> : null}<div className="form-split"><div className="form-row"><label htmlFor="task-edit-schedule">SCHEDULE</label><select id="task-edit-schedule" className="form-control" value={scheduleType} onChange={(event) => setScheduleType(event.target.value)}><option value="manual">Manual</option><option value="interval">Interval</option><option value="cron">Cron</option></select></div>{scheduleType !== "manual" ? <TextField id="task-edit-expression" label={scheduleType === "interval" ? "INTERVAL" : "CRON EXPRESSION"} value={scheduleExpression} onChange={setScheduleExpression}/> : null}</div><div className="form-actions"><button type="button" className="button subtle" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save changes"}</button></div></form></section></div>;
}

function LegacyTaskEditorDialog({ task, busy, onClose, onSubmit }: { task: ResearchTask; busy: boolean; onClose: () => void; onSubmit: (input: TaskFormInput & { status: string }) => void }) {
  const definition = task.query_definition && typeof task.query_definition === "object" && !Array.isArray(task.query_definition) ? task.query_definition as Record<string, unknown> : {};
  const definitionUrls = Array.isArray(definition.urls) ? definition.urls.filter((value): value is string => typeof value === "string") : [];
  const [name, setName] = useState(task.name);
  const [value, setValue] = useState(task.source_type_key === "manual-note" ? task.query_text ?? String(definition.content ?? "") : task.source_type_key === "public-web" && definitionUrls.length > 0 ? definitionUrls.join("\n") : task.query_text ?? "");
  const [status, setStatus] = useState(task.status);
  const [scheduleType, setScheduleType] = useState(task.schedule_type);
  const [scheduleExpression, setScheduleExpression] = useState(task.schedule_expression ?? "6h");
  const [apiForm, setApiForm] = useState<PublicApiFormState>(() => publicApiFormFromTask(task));
  const [formError, setFormError] = useState("");
  const manual = task.source_type_key === "manual-note";
  const publicWeb = task.source_type_key === "public-web";
  const publicApi = task.source_type_key === "public-api";
  const submit = (event: FormEvent) => {
    event.preventDefault(); setFormError("");
    try {
      if (!name.trim()) return;
      if (publicApi) {
        const api = publicApiPayload(apiForm);
        onSubmit({ name: name.trim(), sourceTypeKey: task.source_type_key, value: apiForm.endpoint.trim(), status, scheduleType, scheduleExpression: scheduleExpression.trim(), runNow: false, ...api });
        return;
      }
      if (!value.trim()) return;
      const urls = value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
      onSubmit({
        name: name.trim(), sourceTypeKey: task.source_type_key, value: value.trim(), status, scheduleType,
        scheduleExpression: scheduleExpression.trim(), runNow: false, credentialRef: null,
        configuration: publicWeb ? { url: urls[0] } : {}, queryText: publicWeb ? urls[0]! : value.trim(),
        queryDefinition: manual ? { title: name.trim(), content: value.trim() } : publicWeb ? { title: name.trim(), urls } : { title: name.trim(), query: value.trim() },
      });
    } catch (caught) { setFormError(messageOf(caught)); }
  };
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}><section className="research-dialog modal-open task-dialog" role="dialog" aria-modal="true" aria-label={`Edit ${task.name}`}><div className="modal-head"><div><h2>Edit collection task</h2><p>The source type stays fixed so historical evidence keeps the same provenance.</p></div><button className="icon-button" disabled={busy} onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><form className="form-body" onSubmit={submit}><div className="form-split"><div className="form-row"><label htmlFor="task-edit-name">TASK NAME</label><input id="task-edit-name" className="form-control" value={name} onChange={(event) => setName(event.target.value)} required autoFocus/></div><div className="form-row"><label htmlFor="task-edit-status">STATUS</label><select id="task-edit-status" className="form-control" value={status} onChange={(event) => setStatus(event.target.value)}><option value="active">Active</option><option value="paused">Paused</option><option value="draft">Draft</option><option value="archived">Archived</option></select></div></div>{publicApi ? <PublicApiFields value={apiForm} onChange={setApiForm} idPrefix="api-edit"/> : <div className="form-row"><label htmlFor="task-edit-input">{manual ? "RESEARCH NOTE" : publicWeb ? "PUBLIC URLS — ONE PER LINE" : "SEARCH QUERY"}</label><textarea id="task-edit-input" className="form-control task-input" value={value} onChange={(event) => setValue(event.target.value)} required/></div>}{formError ? <div className="inline-error" role="alert">{formError}</div> : null}<div className="form-split"><div className="form-row"><label htmlFor="task-edit-schedule">SCHEDULE</label><select id="task-edit-schedule" className="form-control" value={scheduleType} onChange={(event) => setScheduleType(event.target.value)}><option value="manual">Manual</option><option value="interval">Interval</option><option value="cron">Cron</option></select></div>{scheduleType !== "manual" ? <div className="form-row"><label htmlFor="task-edit-expression">{scheduleType === "interval" ? "INTERVAL" : "CRON EXPRESSION"}</label><input id="task-edit-expression" className="form-control" value={scheduleExpression} onChange={(event) => setScheduleExpression(event.target.value)} placeholder={scheduleType === "interval" ? "6h" : "0 8 * * *"} required/></div> : null}</div><div className="form-actions"><button type="button" className="button subtle" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy || !name.trim() || (!publicApi && !value.trim())}>{busy ? "Saving…" : "Save changes"}</button></div></form></section></div>;
}

function TaskDeletionDialog({ task, busy, onClose, onConfirm }: { task: ResearchTask; busy: boolean; onClose: () => void; onConfirm: (confirmation: string) => void }) {
  const [confirmation, setConfirmation] = useState("");
  const confirmed = confirmation === task.name;
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}><section className="research-dialog modal-open delete-task-dialog" role="dialog" aria-modal="true" aria-label={`Delete ${task.name}`}><div className="modal-head"><div><h2>Permanently delete this task?</h2><p>The task, its schedule, cursors, and run history will be removed. Collected artifacts and their evidence remain available.</p></div><button className="icon-button" disabled={busy} onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><form className="form-body" onSubmit={(event) => { event.preventDefault(); if (confirmed && !busy) onConfirm(confirmation); }}><div className="deletion-note"><strong>Collected research is retained.</strong><span>Deletion is blocked while a run is queued or active so in-flight collection cannot be orphaned.</span></div><div className="form-row"><label htmlFor="task-delete-confirmation">TYPE <strong>{task.name}</strong> TO CONFIRM</label><input id="task-delete-confirmation" className="form-control" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" autoFocus/></div><div className="form-actions"><button type="button" className="button subtle" disabled={busy} onClick={onClose}>Cancel</button><button className="button danger" disabled={!confirmed || busy}>{busy ? "Deleting…" : "Delete task"}</button></div></form></section></div>;
}

