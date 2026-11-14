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
  summary_text: string | null;
  analysis_result: JsonValue;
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
};

export type QuestionResult = {
  question: QuestionSummary;
  answer: { id: string; answer_text: string; model_ref: string; confidence: number; status: string } | null;
  citations: Array<{
    ordinal: number;
    claim_text: string | null;
    evidence_item_id: string;
    excerpt: string | null;
    artifact_title: string | null;
    canonical_url: string | null;
  }>;
};

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH";
  workspaceId?: string;
  body?: JsonObject;
  query?: Record<string, string | number>;
};

export class ResearchApiError extends Error {
  constructor(message: string, readonly code: string, readonly retryable: boolean) {
    super(message);
    this.name = "ResearchApiError";
  }
}

export type ResearchApiClient = ReturnType<typeof createResearchApiClient>;

export function createResearchApiClient(runtime: ShellRuntimeV1) {
  const request = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
    const result = await runtime.services.http.request<T>({
      target: "research-intelligence",
      path,
      method: options.method ?? "GET",
      headers: options.workspaceId ? { "x-workspace-id": options.workspaceId } : undefined,
      body: options.body,
      query: options.query,
      cacheMode: "bypass",
      signal: runtime.signal,
    });
    if (!result.ok) {
      throw new ResearchApiError(result.error.message, result.error.code, result.error.retryable);
    }
    return result.value.data;
  };

  return {
    listWorkspaces: async () => (await request<{ workspaces: Workspace[] }>("/v1/workspaces")).workspaces,
    createWorkspace: async (input: { workspaceKey: string; name: string }) =>
      (await request<{ workspace: Workspace }>("/v1/workspaces", { method: "POST", body: input })).workspace,
    listProjects: async (workspaceId: string) =>
      (await request<{ projects: Project[] }>("/v1/projects", { workspaceId })).projects,
    createProject: async (workspaceId: string, input: {
      projectKey: string; name: string; description?: string; researchQuestion?: string;
    }) => (await request<{ project: Project }>("/v1/projects", { method: "POST", workspaceId, body: input })).project,
    getProject: async (workspaceId: string, projectId: string) =>
      (await request<{ project: Project }>(`/v1/projects/${projectId}`, { workspaceId })).project,
    listSourceTypes: async (workspaceId: string) =>
      (await request<{ sourceTypes: SourceType[] }>("/v1/source-types", { workspaceId })).sourceTypes,
    listTasks: async (workspaceId: string, projectId: string) =>
      (await request<{ tasks: ResearchTask[] }>(`/v1/projects/${projectId}/sources`, { workspaceId })).tasks,
    createTask: async (workspaceId: string, projectId: string, input: JsonObject) =>
      request<CreatedTask>(`/v1/projects/${projectId}/sources`, {
        method: "POST", workspaceId, body: input,
      }),
    updateTask: async (workspaceId: string, projectId: string, taskId: string, input: JsonObject) =>
      request<{ task: ResearchTask }>(`/v1/projects/${projectId}/collection-specs/${taskId}`, {
        method: "PATCH", workspaceId, body: input,
      }),
    runTask: async (workspaceId: string, projectId: string, taskId: string) =>
      request<{ requestId: string; status: string }>(`/v1/projects/${projectId}/collection-specs/${taskId}/runs`, {
        method: "POST", workspaceId, body: {},
      }),
    listRuns: async (workspaceId: string, projectId: string) =>
      (await request<{ runs: CollectionRun[] }>(`/v1/projects/${projectId}/runs`, { workspaceId, query: { limit: 100 } })).runs,
    listArtifacts: async (workspaceId: string, projectId: string) =>
      (await request<{ artifacts: Artifact[] }>(`/v1/projects/${projectId}/artifacts`, { workspaceId, query: { limit: 100 } })).artifacts,
    listConcepts: async (workspaceId: string, projectId: string) =>
      (await request<{ concepts: Concept[] }>(`/v1/projects/${projectId}/concepts`, { workspaceId })).concepts,
    listObservations: async (workspaceId: string, projectId: string) =>
      (await request<{ observations: Observation[] }>(`/v1/projects/${projectId}/observations`, { workspaceId, query: { limit: 200 } })).observations,
    listQuestions: async (workspaceId: string, projectId: string) =>
      (await request<{ questions: QuestionSummary[] }>(`/v1/projects/${projectId}/questions`, { workspaceId })).questions,
    askQuestion: async (workspaceId: string, projectId: string, question: string) =>
      request<{ questionId: string; status: string }>(`/v1/projects/${projectId}/questions`, {
        method: "POST", workspaceId, body: { question, filters: {} },
      }),
    getQuestion: async (workspaceId: string, questionId: string) =>
      request<QuestionResult>(`/v1/questions/${questionId}`, { workspaceId }),
  };
}
