import type { JsonObject, JsonValue, ShellRuntimeV1 } from "@dotcomrow/shell-contract";

export type Workspace = {
  id: string;
  workspace_key: string;
  name: string;
  status: string;
  workspace_role: string;
  created_at: string;
  updated_at: string;
};

export type Project = {
  id: string;
  project_key: string;
  name: string;
  description: string | null;
  research_question: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  task_count: number;
  run_count?: number;
  artifact_count: number;
  evidence_count?: number;
  observation_count: number;
  finding_count: number;
};

export type ProjectDeletionImpact = {
  project_id: string;
  project_key: string;
  project_name: string;
  task_count: number;
  run_count: number;
  artifact_count: number;
  external_object_count: number;
  evidence_count: number;
  observation_count: number;
  finding_count: number;
  question_count: number;
  investigation_count: number;
  program_count: number;
  policy_rule_count: number;
};

export type PolicyRuleConditions = {
  minimum_complaints: number;
  minimum_feature_requests: number;
  minimum_strengths: number;
  minimum_distinct_sources: number;
  minimum_rating_count: number;
  maximum_rating: number | null;
  minimum_engagement_score: number;
  source_types: string[];
};

export type PolicyRuleActions = {
  base_score: number;
  complaint_weight: number;
  feature_request_weight: number;
  source_weight: number;
  strength_weight: number;
  maximum_score_contribution: number;
  priority: number;
  revisit_hours: number;
  minimum_confidence: number | null;
  use_ai_summary: boolean | null;
  promote_immediately: boolean;
  reason: string;
};

export type ProjectPolicyRule = {
  id: string;
  workspace_id: string;
  project_id: string;
  rule_key: string;
  name: string;
  description: string | null;
  decision_point: string;
  status: "active" | "disabled";
  sort_order: number;
  conditions: PolicyRuleConditions;
  actions: PolicyRuleActions;
  version: number;
  created_at: string;
  updated_at: string;
};

export type SourceType = {
  source_type_key: string;
  category: string;
  name: string;
  auth_type: string;
  enabled_by_default: boolean;
  capabilities: JsonValue;
  policy: JsonValue;
  connector_available: boolean;
};

export type ResearchTask = {
  task_id: string;
  spec_key: string;
  name: string;
  status: string;
  schedule_type: string;
  schedule_expression: string | null;
  schedule_timezone: string;
  next_run_at: string | null;
  source_type_key: string;
  source_name: string;
  source_status: string;
  credential_ref: string | null;
  connection_configuration: JsonValue;
  query_text: string | null;
  query_definition: JsonValue;
  latest_run_id: string | null;
  latest_run_status: string | null;
  latest_run_requested_at: string | null;
  latest_run_finished_at: string | null;
  latest_records_seen: number | null;
  latest_artifacts_created: number | null;
  latest_error_summary: string | null;
};

export type CreatedTask = {
  connection: { id: string; source_type_key: string; connection_key: string; name: string; status: string };
  query: { id: string; query_key: string; name: string };
  collectionSpec: { id: string; spec_key: string; name: string; status: string; schedule_type: string };
};

export type DeletedTask = {
  deletedTaskId: string;
  impact: { task_id: string; task_name: string; run_count: number; artifact_count: number };
  artifactsRetained: boolean;
  orphanedQueryRemoved: boolean;
  orphanedSourceConnectionRemoved: boolean;
};

export type CollectionRun = {
  id: string;
  task_id: string;
  task_name: string;
  source_type_key: string;
  status: string;
  requested_at: string;
  started_at: string | null;
  finished_at: string | null;
  records_seen: number;
  artifacts_created: number;
  artifacts_updated: number;
  errors_count: number;
  error_summary: string | null;
  correlation_id: string;
};

export type Artifact = {
  id: string;
  title: string | null;
  canonical_url: string | null;
  media_type: string;
  captured_at: string;
  source_type_key: string;
  source_name: string;
  investigation_id: string | null;
  summary_text: string | null;
  confidence: number | null;
  model_ref: string | null;
  processing_status: string | null;
  processing_error: string | null;
};

export type Concept = {
  entity_id: string;
  entity_key: string;
  display_name: string;
  artifact_count: number;
  mention_count: number;
  distinct_source_count: number;
  complaint_count: number;
  feature_request_count: number;
  strength_count: number;
  importance_score: number | null;
  window_end: string;
};

export type Observation = {
  id: string;
  observation_type: string;
  label: string | null;
  polarity: string | null;
  value_text: string | null;
  confidence: number;
  evidence_count: number;
  observed_at: string;
  entity_name: string | null;
  evidence_item_id: string | null;
  artifact_title: string | null;
  canonical_url: string | null;
};

export type OpportunityEvidence = {
  id: string;
  excerpt: string | null;
  confidence: number;
  artifact_title: string | null;
  canonical_url: string | null;
  source_name: string;
  source_type_key: string;
  weight: number;
  rationale: string | null;
};

export type Opportunity = {
  id: string;
  finding_type: string;
  title: string;
  thesis: string | null;
  status: string;
  priority: string | null;
  current_score: number | null;
  score_version: string | null;
  evidence_count: number;
  metrics: JsonValue;
  first_seen_at: string;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
  evidence: OpportunityEvidence[];
};

export type InvestigationRecipe = {
  recipe_key: string;
  version: string;
  domain_pack_key: string | null;
  name: string;
  description: string | null;
  target_kinds: string[];
  definition: JsonValue;
};

export type InvestigationStep = {
  id: string;
  step_key: string;
  name: string;
  source_type_key: string;
  status: string;
  step_order: number;
  required: boolean;
  collection_spec_id: string | null;
  task_name: string | null;
  latest_run_status: string | null;
  latest_artifacts_created: number | null;
  error_summary: string | null;
};

export type Investigation = {
  id: string;
  parent_investigation_id: string | null;
  target_kind: string;
  target_id: string | null;
  target_name: string;
  target_uri: string | null;
  status: string;
  depth: number;
  max_depth: number;
  recipe_key: string;
  recipe_version: string;
  recipe_name: string;
  created_at: string;
  updated_at: string;
  steps: InvestigationStep[];
};

export type ResearchProgram = {
  id: string;
  program_key: string;
  name: string;
  description: string | null;
  status: string;
  mode: string;
  seed_terms: JsonValue;
  seed_urls: JsonValue;
  discovery_policy: JsonValue;
  revisit_policy: JsonValue;
  budget: JsonValue;
  source_count: number;
  task_count: number;
  frontier_count: number;
  frontier_pending: number;
  frontier_indexed: number;
  last_frontier_fetch_at: string | null;
  created_at: string;
  updated_at: string;
};

export type DiscoveryFrontierEntry = {
  id: string;
  parent_frontier_id: string | null;
  canonical_url: string;
  depth: number;
  priority: number;
  status: string;
  attempts: number;
  last_http_status: number | null;
  last_content_sha256: string | null;
  last_fetched_at: string | null;
  next_fetch_at: string;
  discovered_from: string | null;
  metadata: JsonValue;
  error_summary: string | null;
  created_at: string;
  updated_at: string;
};

export type DiscoveryFrontierSummary = {
  total: number;
  pending: number;
  indexed: number;
  failed: number;
};

export type QuestionSummary = {
  id: string;
  question_text: string;
  status: string;
  created_at: string;
  answered_at: string | null;
  answer_id: string | null;
  answer_text: string | null;
  model_ref: string | null;
  confidence: number | null;
  source?: "openwebui" | "processing-ledger";
};

export type QuestionResult = {
  question: QuestionSummary;
  answer: { id: string; answer_text: string; model_ref: string; confidence: number; status: string; source?: "openwebui" } | null;
  citations: Array<{
    ordinal: number;
    claim_text: string | null;
    evidence_item_id: string;
    excerpt: string | null;
    artifact_title: string | null;
    canonical_url: string | null;
  }>;
};

export type Pagination = { limit: number; offset: number; hasMore: boolean; total?: number };
export type PagedResult<T> = { items: T[]; pagination: Pagination };

export type StorageUsageCategory = { key: string; bytes: number; recordCount: number };
export type StorageEntitlement = {
  planKey: string;
  planName: string;
  quotaBytes: number;
  entitlementRole: string | null;
  entitlementStatus: "assigned" | "missing";
};
export type StorageUsage = {
  workspaceId: string;
  planKey: string;
  planName: string;
  quotaBytes: number;
  entitlementRole: string | null;
  entitlementStatus: "assigned" | "missing";
  usedBytes: number;
  availableBytes: number;
  usedPercent: number;
  warningPercent: number;
  enforcementMode: "observe" | "warn" | "block";
  state: "ok" | "warning" | "limit_reached" | "unassigned";
  categories: StorageUsageCategory[];
  unmeteredExternalObjects: number;
  calculatedAt: string;
};
export type StorageCleanupRule = {
  id: string;
  workspace_id: string;
  project_id: string | null;
  name: string;
  status: "draft" | "active" | "paused" | "disabled";
  schedule: JsonValue;
  conditions: JsonValue;
  actions: JsonValue;
  next_run_at: string | null;
  last_run_at: string | null;
  last_result: JsonValue | null;
  created_at: string;
  updated_at: string;
};
export type StorageCleanupPreview = {
  artifactCount: number;
  estimatedBytes: number;
  oldestCapturedAt: string | null;
};

type RequestOptions = {
  workspaceId?: string;
  path?: Record<string, string>;
  body?: JsonObject;
  query?: Record<string, string | number>;
};

export class ResearchApiError extends Error {
  constructor(message: string, readonly code: string, readonly retryable: boolean) {
    super(message);
    this.name = "ResearchApiError";
  }
}

type ShellResearchApi = ReturnType<typeof createResearchApiClient>;
type SignalAnswerMethods = "findPendingSignalAnswer" | "watchSignalAnswer";
export type ResearchApiClient = Omit<ShellResearchApi, SignalAnswerMethods> & Pick<Partial<ShellResearchApi>, SignalAnswerMethods>;

const actionPrefix = "gravitee_research_api_";
const signalAnswerQueueSeconds = 480;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function actionName(operationId: string): string {
  return `${actionPrefix}${operationId.toLowerCase()}`;
}

function operationName(operationId: string): string {
  return `Research${operationId[0]?.toUpperCase() ?? ""}${operationId.slice(1)}`;
}

export function createResearchApiClient(runtime: ShellRuntimeV1) {
  const releaseChannel = runtime.app.releaseChannel;
  const useSignalAnswerKafka = releaseChannel === "preview" || releaseChannel === "production";
  const submitSignalAnswer = async (workspaceId: string, projectId: string, question: string) => {
    const questionId = crypto.randomUUID();
    const result = await runtime.services.graphql.execute<JsonObject>({
      target: "platform-graphql",
      transport: "websocket",
      document: `mutation SubmitPlatformOperation($input: json!) { publish_async_request(input: $input) }`,
      operationName: "SubmitPlatformOperation",
      variables: {input: {
        request_id: questionId,
        handler: `signal-${releaseChannel}-answer`,
        operation: "ask",
        payload: {workspaceId, projectId, question},
        expires_in_seconds: signalAnswerQueueSeconds,
      }},
      idempotencyKey: questionId,
      signal: runtime.signal,
      cacheMode: "bypass",
    } as Parameters<typeof runtime.services.graphql.execute<JsonObject>>[0] & {transport: "websocket"});
    if (!result.ok) throw new ResearchApiError(result.error.message, result.error.code, result.error.retryable);
    const response = asRecord(asRecord(result.value.data).publish_async_request);
    if (response.request_id !== questionId) {
      const first = Array.isArray(result.value.errors) ? asRecord(result.value.errors[0]) : {};
      throw new ResearchApiError(
        typeof first.message === "string" ? first.message : "The Signal answer could not be queued.",
        "SIGNAL_ANSWER_NOT_QUEUED", true,
      );
    }
    const expiresAt = typeof response.expires_at === "string" ? Date.parse(response.expires_at) : NaN;
    return {
      questionId, status: "queued", transport: "kafka" as const,
      expiresAt: Number.isFinite(expiresAt) ? expiresAt : Date.now() + signalAnswerQueueSeconds * 1000,
    };
  };
  const request = async <T>(operationId: string, options: RequestOptions = {}): Promise<T> => {
    const fieldName = actionName(operationId);
    const graphqlOperationName = operationName(operationId);
    const headers: JsonObject = {
      ...(runtime.app.releaseChannel === "preview" ? { "X-Research-Channel": "preview" } : {}),
      ...(options.workspaceId ? { "X-Workspace-ID": options.workspaceId } : {}),
    };
    const input: JsonObject = {
      ...(Object.keys(headers).length ? { headers } : {}),
      ...(options.path ? { path: options.path } : {}),
      ...(options.query ? { query: options.query } : {}),
      ...(options.body ? { body: options.body } : {}),
    };
    const graphqlRequest = {
      target: "platform-graphql",
      transport: "websocket",
      document: `mutation ${graphqlOperationName}($input: json!) { ${fieldName}(input: $input) }`,
      operationName: graphqlOperationName,
      variables: { input },
      cacheMode: "bypass",
      signal: runtime.signal,
    } as Parameters<typeof runtime.services.graphql.execute<JsonObject>>[0] & {
      transport: "websocket";
    };
    const result = await runtime.services.graphql.execute<JsonObject>(graphqlRequest);
    if (!result.ok) {
      throw new ResearchApiError(result.error.message, result.error.code, result.error.retryable);
    }
    const graphqlErrors = result.value.errors;
    if (Array.isArray(graphqlErrors) && graphqlErrors.length > 0) {
      const first = asRecord(graphqlErrors[0]);
      throw new ResearchApiError(
        typeof first.message === "string" ? first.message : "The research GraphQL action failed.",
        "GRAPHQL_ACTION_FAILED",
        false,
      );
    }
    const data = asRecord(result.value.data);
    if (!(fieldName in data)) {
      throw new ResearchApiError(`Research action ${fieldName} returned no data.`, "GRAPHQL_ACTION_EMPTY", true);
    }
    return data[fieldName] as T;
  };

  return {
    getStorageEntitlement: async () =>
      (await request<{ entitlement: StorageEntitlement }>("getStorageEntitlement")).entitlement,
    listWorkspaces: async () => (await request<{ workspaces: Workspace[] }>("listWorkspaces")).workspaces,
    createWorkspace: async (input: { workspaceKey: string; name: string }) =>
      (await request<{ workspace: Workspace }>("createWorkspace", { body: input })).workspace,
    listProjects: async (workspaceId: string) =>
      (await request<{ projects: Project[] }>("listProjects", { workspaceId })).projects,
    createProject: async (workspaceId: string, input: {
      projectKey: string; name: string; description?: string; researchQuestion?: string;
    }) => (await request<{ project: Project }>("createProject", { workspaceId, body: input })).project,
    getProject: async (workspaceId: string, projectId: string) =>
      (await request<{ project: Project }>("getProject", { workspaceId, path: { projectId } })).project,
    getStorageUsage: async (workspaceId: string) =>
      (await request<{ usage: StorageUsage }>("getStorageUsage", { workspaceId })).usage,
    listStorageCleanupRules: async (workspaceId: string) =>
      (await request<{ rules: StorageCleanupRule[] }>("listStorageCleanupRules", { workspaceId })).rules,
    createStorageCleanupRule: async (workspaceId: string, input: JsonObject) =>
      request<{ rule: StorageCleanupRule; executionEnabled: false }>("createStorageCleanupRule", {
        workspaceId, body: input,
      }),
    previewStorageCleanupRule: async (workspaceId: string, ruleId: string) =>
      (await request<{ preview: StorageCleanupPreview; executionEnabled: false }>("previewStorageCleanupRule", {
        workspaceId, path: { ruleId },
      })).preview,
    getProjectDeletionImpact: async (workspaceId: string, projectId: string) =>
      request<{ impact: ProjectDeletionImpact; externalObjectsRetained: boolean }>("getProjectDeletionImpact", {
        workspaceId, path: { projectId },
      }),
    deleteProject: async (workspaceId: string, projectId: string, confirmation: string) =>
      request<{ deletedProjectId: string; impact: ProjectDeletionImpact; externalObjectsRetained: boolean; orphanedSourceConnectionsRemoved: number }>("deleteProject", {
        workspaceId, path: { projectId }, body: { confirmation },
      }),
    listProjectPolicyRules: async (workspaceId: string, projectId: string) =>
      (await request<{ rules: ProjectPolicyRule[] }>("listProjectPolicyRules", {
        workspaceId, path: { projectId },
      })).rules,
    createProjectPolicyRule: async (workspaceId: string, projectId: string, input: JsonObject) =>
      (await request<{ rule: ProjectPolicyRule }>("createProjectPolicyRule", {
        workspaceId, path: { projectId }, body: input,
      })).rule,
    updateProjectPolicyRule: async (workspaceId: string, projectId: string, ruleId: string, input: JsonObject) =>
      (await request<{ rule: ProjectPolicyRule }>("updateProjectPolicyRule", {
        workspaceId, path: { projectId, ruleId }, body: input,
      })).rule,
    deleteProjectPolicyRule: async (workspaceId: string, projectId: string, ruleId: string, expectedVersion: number) =>
      request<{ deletedRuleId: string; version: number }>("deleteProjectPolicyRule", {
        workspaceId, path: { projectId, ruleId }, body: { expectedVersion },
      }),
    reevaluateProjectPolicy: async (workspaceId: string, projectId: string) =>
      request<{ batchId: string; artifactsQueued: number; queueErrors: string[] }>("reevaluateProjectPolicy", {
        workspaceId, path: { projectId }, body: { limit: 5000 },
      }),
    listSourceTypes: async (workspaceId: string) =>
      (await request<{ sourceTypes: SourceType[] }>("listSourceTypes", { workspaceId })).sourceTypes,
    listInvestigationRecipes: async (workspaceId: string) =>
      (await request<{ recipes: InvestigationRecipe[] }>("listInvestigationRecipes", { workspaceId })).recipes,
    listInvestigations: async (workspaceId: string, projectId: string) =>
      (await request<{ investigations: Investigation[] }>("listInvestigations", {
        workspaceId, path: { projectId },
      })).investigations,
    createInvestigation: async (workspaceId: string, projectId: string, input: JsonObject) =>
      request<{ investigationId: string; status: string; tasks: JsonValue[]; queueErrors: string[] }>("createInvestigation", {
        workspaceId, path: { projectId }, body: input,
      }),
    listResearchPrograms: async (workspaceId: string, projectId: string) =>
      (await request<{ programs: ResearchProgram[] }>("listResearchPrograms", {
        workspaceId, path: { projectId },
      })).programs,
    createResearchProgram: async (workspaceId: string, projectId: string, input: JsonObject) =>
      request<{ programId: string; status: string; taskCount: number }>("createResearchProgram", {
        workspaceId, path: { projectId }, body: input,
      }),
    updateResearchProgram: async (workspaceId: string, projectId: string, programId: string, status: string) =>
      request<{ program: ResearchProgram }>("updateResearchProgram", {
        workspaceId, path: { projectId, programId }, body: { status },
      }),
    listDiscoveryFrontier: async (workspaceId: string, projectId: string, programId: string, limit = 10, offset = 0) => {
      const response = await request<{ frontier: DiscoveryFrontierEntry[]; pagination: Pagination; summary: DiscoveryFrontierSummary }>("listDiscoveryFrontier", {
        workspaceId, path: { projectId, programId }, query: { limit, offset },
      });
      return { items: response.frontier, pagination: response.pagination, summary: response.summary };
    },
    listTasks: async (workspaceId: string, projectId: string) =>
      (await request<{ tasks: ResearchTask[] }>("listResearchTasks", { workspaceId, path: { projectId } })).tasks,
    createTask: async (workspaceId: string, projectId: string, input: JsonObject) =>
      request<CreatedTask>("createResearchTask", {
        workspaceId, path: { projectId }, body: input,
      }),
    updateTask: async (workspaceId: string, projectId: string, taskId: string, input: JsonObject) =>
      request<{ task: ResearchTask }>("updateResearchTask", {
        workspaceId, path: { projectId, specId: taskId }, body: input,
      }),
    deleteTask: async (workspaceId: string, projectId: string, taskId: string, confirmation: string) =>
      request<DeletedTask>("deleteResearchTask", {
        workspaceId, path: { projectId, specId: taskId }, body: { confirmation },
      }),
    runTask: async (workspaceId: string, projectId: string, taskId: string) =>
      request<{ requestId: string; status: string }>("queueCollectionRun", {
        workspaceId, path: { projectId, specId: taskId }, body: {},
      }),
    listRuns: async (workspaceId: string, projectId: string, limit = 20, offset = 0): Promise<PagedResult<CollectionRun>> => {
      const response = await request<{ runs: CollectionRun[]; pagination?: Pagination }>("listCollectionRuns", { workspaceId, path: { projectId }, query: { limit, offset } });
      return { items: response.runs, pagination: response.pagination ?? { limit, offset, hasMore: response.runs.length === limit } };
    },
    listArtifacts: async (workspaceId: string, projectId: string, limit = 20, offset = 0): Promise<PagedResult<Artifact>> => {
      const response = await request<{ artifacts: Artifact[]; pagination?: Pagination }>("listArtifacts", { workspaceId, path: { projectId }, query: { limit, offset } });
      return { items: response.artifacts, pagination: response.pagination ?? { limit, offset, hasMore: response.artifacts.length === limit } };
    },
    listConcepts: async (workspaceId: string, projectId: string, limit = 20, offset = 0): Promise<PagedResult<Concept>> => {
      const response = await request<{ concepts: Concept[]; pagination?: Pagination }>("listConcepts", { workspaceId, path: { projectId }, query: { limit, offset } });
      return { items: response.concepts, pagination: response.pagination ?? { limit, offset, hasMore: response.concepts.length === limit } };
    },
    listObservations: async (workspaceId: string, projectId: string, limit = 30, offset = 0): Promise<PagedResult<Observation>> => {
      const response = await request<{ observations: Observation[]; pagination?: Pagination }>("listObservations", { workspaceId, path: { projectId }, query: { limit, offset } });
      return { items: response.observations, pagination: response.pagination ?? { limit, offset, hasMore: response.observations.length === limit } };
    },
    listOpportunities: async (workspaceId: string, projectId: string, limit = 20, offset = 0): Promise<PagedResult<Opportunity>> => {
      const response = await request<{ opportunities: Opportunity[]; pagination?: Pagination }>("listOpportunities", { workspaceId, path: { projectId }, query: { limit, offset, includeEvidence: "false" } });
      return { items: response.opportunities, pagination: response.pagination ?? { limit, offset, hasMore: response.opportunities.length === limit } };
    },
    getOpportunity: async (workspaceId: string, projectId: string, opportunityId: string) =>
      (await request<{ opportunity: Opportunity }>("getOpportunity", { workspaceId, path: { projectId, opportunityId } })).opportunity,
    listQuestions: async (workspaceId: string, projectId: string, limit = 20, offset = 0): Promise<PagedResult<QuestionSummary>> => {
      const response = await request<{ questions: QuestionSummary[]; pagination?: Pagination }>("listQuestions", { workspaceId, path: { projectId }, query: { limit, offset } });
      return { items: response.questions, pagination: response.pagination ?? { limit, offset, hasMore: response.questions.length === limit } };
    },
    askQuestion: async (workspaceId: string, projectId: string, question: string) =>
      useSignalAnswerKafka ? submitSignalAnswer(workspaceId, projectId, question)
        : request<{ questionId: string; status: string; transport?: undefined; expiresAt?: undefined }>("askQuestion", {
          workspaceId, path: { projectId }, body: { question, filters: {} },
        }),
    findPendingSignalAnswer: async (workspaceId: string, projectId: string) => {
      if (!useSignalAnswerKafka) return null;
      const result = await runtime.services.graphql.execute<JsonObject>({
        target: "platform-graphql",
        transport: "websocket",
        document: `query FindPendingSignalAnswer($operationType: String!, $scope: jsonb!, $now: timestamptz!) {
          graphql_client_async_messages(
            where: {
              operation_type: {_eq: $operationType}
              request_payload: {_contains: $scope}
              status: {_in: ["accepted", "pending", "queued", "scheduled", "leased", "running", "retry-scheduled"]}
              expires_at: {_gt: $now}
            }
            order_by: {created_at: desc}
            limit: 1
          ) { request_id request_payload expires_at }
        }`,
        operationName: "FindPendingSignalAnswer",
        variables: {
          operationType: `signal.${releaseChannel}.answer`,
          scope: {payload: {workspaceId, projectId}},
          now: new Date().toISOString(),
        },
        signal: runtime.signal,
        cacheMode: "bypass",
      } as Parameters<typeof runtime.services.graphql.execute<JsonObject>>[0] & {transport: "websocket"});
      if (!result.ok) throw new ResearchApiError(result.error.message, result.error.code, result.error.retryable);
      const graphqlErrors = result.value.errors;
      if (Array.isArray(graphqlErrors) && graphqlErrors.length > 0) {
        const error = asRecord(graphqlErrors[0]);
        throw new ResearchApiError(
          typeof error.message === "string" ? error.message : "Unable to restore the pending Signal answer.",
          "SIGNAL_ANSWER_LOOKUP_FAILED", true,
        );
      }
      const rows = asRecord(result.value.data).graphql_client_async_messages;
      const row = asRecord(Array.isArray(rows) ? rows[0] : null);
      const questionText = asRecord(asRecord(row.request_payload).payload).question;
      const expiresAt = typeof row.expires_at === "string" ? Date.parse(row.expires_at) : NaN;
      return typeof row.request_id === "string" && typeof questionText === "string" && Number.isFinite(expiresAt)
        ? { questionId: row.request_id, questionText, expiresAt, transport: "kafka" as const }
        : null;
    },
    watchSignalAnswer: (questionId: string, deliver: (result: QuestionResult | Error) => void, signal: AbortSignal) =>
      runtime.services.operations.subscribe(questionId, (receipt) => {
        if (receipt.state === "succeeded") {
          const result = asRecord(receipt.result);
          if (asRecord(result.question).id === questionId && asRecord(result.answer).id === questionId &&
              typeof asRecord(result.answer).answer_text === "string" && Array.isArray(result.citations)) {
            deliver(result as unknown as QuestionResult);
          } else {
            deliver(new Error("Signal returned an invalid answer."));
          }
        } else if (["failed", "cancelled", "expired", "dead-lettered"].includes(receipt.state)) {
          deliver(new Error("The Signal answer could not be generated."));
        }
      }, {signal}),
    getQuestion: async (workspaceId: string, questionId: string) =>
      request<QuestionResult>("getQuestion", { workspaceId, path: { questionId } }),
  };
}
