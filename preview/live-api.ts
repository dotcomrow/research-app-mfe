import type {
  Artifact, CollectionRun, Concept, DiscoveryFrontierEntry, Investigation, InvestigationRecipe, Observation, Opportunity, Project, ProjectDeletionImpact, ProjectPolicyRule, QuestionResult,
  QuestionSummary, ResearchApiClient, ResearchProgram, ResearchTask, SourceType, StorageCleanupRule, StorageEntitlement, StorageUsage, Workspace,
} from "../src/research-api";

const now = new Date().toISOString();
const workspace: Workspace = {
  id: "10000000-0000-4000-8000-000000000001", workspace_key: "app-opportunity-lab",
  name: "App opportunity lab", status: "active", workspace_role: "owner", created_at: now, updated_at: now,
};

let projects: Project[] = [{
  id: "20000000-0000-4000-8000-000000000001", project_key: "consumer-app-gaps", name: "Consumer app gaps",
  description: "Find established products whose users repeatedly describe an unmet need.",
  research_question: "Which recurring complaints could support a focused paid product?", status: "active",
  created_at: now, updated_at: now, task_count: 3, run_count: 12, artifact_count: 148,
  evidence_count: 212, observation_count: 37, finding_count: 2,
}];

const sourceTypes: SourceType[] = [
  ["public-web", "web", "Public website", "none"], ["public-api", "api", "Public API", "none"],
  ["public-video", "media", "Public video or transcript", "none"],
  ["rss-atom", "feed", "RSS or Atom feed", "none"], ["manual-note", "manual", "Manual note", "none"],
  ["apple-app-store", "software-marketplace", "Apple App Store", "public"],
  ["hacker-news", "community", "Hacker News", "public"],
].map(([key, category, name, auth]) => ({
  source_type_key: key!, category: category!, name: name!, auth_type: auth!, enabled_by_default: true,
  capabilities: {}, policy: {}, connector_available: true,
}));

let tasks: ResearchTask[] = [
  {
    task_id: "30000000-0000-4000-8000-000000000001", spec_key: "reddit-pain", name: "Reddit complaint scan",
    status: "active", schedule_type: "interval", schedule_expression: "6h", schedule_timezone: "UTC", next_run_at: now,
    source_type_key: "public-api", source_name: "Reddit public search", source_status: "configured",
    credential_ref: null, connection_configuration: { endpoint: "https://www.reddit.com/search.json", method: "GET", protocol: "rest" },
    query_text: "apps frustrating OR missing feature", query_definition: {},
    latest_run_id: "40000000-0000-4000-8000-000000000001", latest_run_status: "succeeded",
    latest_run_requested_at: now, latest_run_finished_at: now, latest_records_seen: 64,
    latest_artifacts_created: 18, latest_error_summary: null,
  },
  {
    task_id: "30000000-0000-4000-8000-000000000002", spec_key: "product-feeds", name: "Product and launch feeds",
    status: "active", schedule_type: "interval", schedule_expression: "12h", schedule_timezone: "UTC", next_run_at: now,
    source_type_key: "rss-atom", source_name: "Launch feeds", source_status: "configured",
    credential_ref: null, connection_configuration: {},
    query_text: "productivity workflow finance", query_definition: {},
    latest_run_id: "40000000-0000-4000-8000-000000000002", latest_run_status: "succeeded",
    latest_run_requested_at: now, latest_run_finished_at: now, latest_records_seen: 91,
    latest_artifacts_created: 27, latest_error_summary: null,
  },
  {
    task_id: "30000000-0000-4000-8000-000000000003", spec_key: "interview-notes", name: "Founder interview notes",
    status: "paused", schedule_type: "manual", schedule_expression: null, schedule_timezone: "UTC", next_run_at: null,
    source_type_key: "manual-note", source_name: "Interview notes", source_status: "configured",
    credential_ref: null, connection_configuration: {},
    query_text: "manual customer discovery", query_definition: {}, latest_run_id: null, latest_run_status: null,
    latest_run_requested_at: null, latest_run_finished_at: null, latest_records_seen: null,
    latest_artifacts_created: null, latest_error_summary: null,
  },
];

let runs: CollectionRun[] = tasks.slice(0, 2).map((task, index) => ({
  id: task.latest_run_id!, task_id: task.task_id, task_name: task.name, source_type_key: task.source_type_key,
  status: "succeeded", requested_at: now, started_at: now, finished_at: now,
  records_seen: task.latest_records_seen!, artifacts_created: task.latest_artifacts_created!, artifacts_updated: 0,
  errors_count: 0, error_summary: null, correlation_id: `preview-${index + 1}`,
}));

const artifacts: Artifact[] = [
  {
    id: "50000000-0000-4000-8000-000000000001", title: "Teams are still exporting reviews into spreadsheets",
    canonical_url: "https://example.com/research/review-analysis", media_type: "text/html", captured_at: now,
    source_type_key: "public-web", source_name: "Public web",
    investigation_id: null,
    summary_text: "Small product teams want review clustering without enterprise pricing or a long setup process.",
    confidence: 0.91, model_ref: "ollama/local-summary", processing_status: "succeeded", processing_error: null,
  },
  {
    id: "50000000-0000-4000-8000-000000000002", title: "Users ask for a privacy-first subscription tracker",
    canonical_url: "https://example.com/research/subscription-tracker", media_type: "application/json", captured_at: now,
    source_type_key: "public-api", source_name: "Reddit public search",
    investigation_id: null,
    summary_text: "Recurring requests emphasize local-first data, shared household access, and reliable renewal alerts.",
    confidence: 0.86, model_ref: "ollama/local-summary", processing_status: "succeeded", processing_error: null,
  },
];

const concepts: Concept[] = [
  ["review analysis", 43, 68, 9, 18, 4, 0.92], ["subscription alerts", 31, 46, 12, 15, 3, 0.85],
  ["privacy first", 27, 39, 7, 11, 8, 0.79],
].map(([name, artifactCount, mentionCount, complaintCount, featureCount, strengthCount, score], index) => ({
  entity_id: `60000000-0000-4000-8000-00000000000${index + 1}`, entity_key: String(name).replace(/ /g, "-"),
  display_name: String(name), artifact_count: Number(artifactCount), mention_count: Number(mentionCount), distinct_source_count: 4,
  complaint_count: Number(complaintCount), feature_request_count: Number(featureCount), strength_count: Number(strengthCount),
  importance_score: Number(score), window_end: now,
}));

const observations: Observation[] = [
  ["complaint", "Manual review tagging takes too long", "negative", "Teams lose hours grouping the same themes each week", 0.94, 11],
  ["feature-request", "Shared household renewals", "positive", "Couples want one subscription calendar with separate ownership", 0.89, 8],
  ["strength", "Local-first storage builds trust", "positive", "Users praise tools that do not require bank credentials", 0.87, 7],
  ["willingness-to-pay", "Simple reporting is worth a small monthly fee", "positive", "$8 to $15 monthly appears acceptable for dependable exports and alerts", 0.76, 5],
].map(([type, label, polarity, value, confidence, evidence], index) => ({
  id: `70000000-0000-4000-8000-00000000000${index + 1}`, observation_type: String(type), label: String(label),
  polarity: String(polarity), value_text: String(value), confidence: Number(confidence), evidence_count: Number(evidence),
  observed_at: now, entity_name: concepts[index % concepts.length]!.display_name,
  evidence_item_id: `80000000-0000-4000-8000-00000000000${index + 1}`,
  artifact_title: artifacts[index % artifacts.length]!.title, canonical_url: artifacts[index % artifacts.length]!.canonical_url,
}));

const opportunities: Opportunity[] = [
  {
    id: "72000000-0000-4000-8000-000000000001", finding_type: "opportunity-candidate", title: "Functional opportunity with a long evidence-backed title",
    thesis: "A detailed opportunity summary can contain long source language and must leave the score visible without overflowing the card at narrow widths.",
    status: "active", priority: "urgent", current_score: 100, score_version: "preview-v1", evidence_count: 11,
    metrics: { reasons: ["default-policy", "independent-source-support", "feature-request-convergence", "recurring-complaints", "promotion-threshold"] },
    first_seen_at: now, last_seen_at: now, created_at: now, updated_at: now, evidence: [],
  },
  {
    id: "72000000-0000-4000-8000-000000000002", finding_type: "opportunity-candidate", title: "Business opportunity",
    thesis: "A second card verifies that repeated findings remain aligned throughout a responsive list.",
    status: "active", priority: "normal", current_score: 87, score_version: "preview-v1", evidence_count: 6,
    metrics: { reasons: ["independent-source-support", "recurring-complaints"] },
    first_seen_at: now, last_seen_at: now, created_at: now, updated_at: now, evidence: [],
  },
];

let questions: QuestionSummary[] = [{
  id: "90000000-0000-4000-8000-000000000001", question_text: "What is the clearest small-product opportunity?",
  status: "answered", created_at: now, answered_at: now, answer_id: "91000000-0000-4000-8000-000000000001",
  answer_text: "A focused review-insight tool for small app teams has the strongest combination of recurring pain, clear buyers, and a lightweight first product.",
  model_ref: "ollama/local-answer", confidence: 0.87,
}];

const investigationRecipes: InvestigationRecipe[] = [
  {
    recipe_key: "product-landscape", version: "1.0.0", domain_pack_key: "app-opportunity",
    name: "Product and competitor landscape",
    description: "Find similar applications, reviews, pricing, ratings, complaints, strengths, and discussion.",
    target_kinds: ["entity", "finding", "observation", "artifact", "topic"], definition: {},
  },
  {
    recipe_key: "generic-landscape", version: "1.0.0", domain_pack_key: "core",
    name: "Generic landscape expansion", description: "Collect the target and independent public discussion.",
    target_kinds: ["entity", "finding", "observation", "artifact", "topic"], definition: {},
  },
];

let investigations: Investigation[] = [];
let programs: ResearchProgram[] = [{
  id: "95000000-0000-4000-8000-000000000001", program_key: "emerging-customer-app-opportunities",
  name: "Emerging Customer App Opportunities", description: "Continuously scan public sources for repeated customer pain.",
  status: "active", mode: "continuous", seed_terms: ["customer app opportunities"], seed_urls: [],
  discovery_policy: { follow_links: true, max_depth: 2 }, revisit_policy: { broad_interval: "1d" }, budget: { max_pages_per_cycle: 100 },
  source_count: 3, task_count: 6, frontier_count: 42, frontier_pending: 2, frontier_indexed: 39,
  last_frontier_fetch_at: now, created_at: now, updated_at: now,
}];
const frontier: DiscoveryFrontierEntry[] = Array.from({ length: 42 }, (_, index) => ({
  id: `96000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`, parent_frontier_id: null,
  canonical_url: `https://example.com/research/customer-opportunity-${index + 1}/a-long-descriptive-source-path`,
  depth: index % 3, priority: 100 - index, status: index === 41 ? "failed" : index < 2 ? "pending" : "indexed",
  attempts: index === 41 ? 3 : 0, last_http_status: index === 41 ? 503 : 200, last_content_sha256: null,
  last_fetched_at: index < 2 ? null : now, next_fetch_at: now, discovered_from: index === 0 ? "seed" : "scheduled-source",
  metadata: {}, error_summary: index === 41 ? "Preview retry exhausted" : null, created_at: now, updated_at: now,
}));
let policyRules: ProjectPolicyRule[] = [];
const storageUsage: StorageUsage = {
  workspaceId: workspace.id, planKey: "storage-5gb", planName: "5 GB",
  quotaBytes: 5 * 1024 * 1024 * 1024,
  entitlementRole: "suncoast-research-storage-5gb", entitlementStatus: "assigned",
  usedBytes: 1_384_120_320, availableBytes: 3_984_588_800, usedPercent: 25.78,
  warningPercent: 80, enforcementMode: "observe", state: "ok", unmeteredExternalObjects: 0,
  calculatedAt: now,
  categories: [
    { key: "collected_data", bytes: 996_147_200, recordCount: 18_420 },
    { key: "generated_data", bytes: 335_544_320, recordCount: 46_281 },
    { key: "questions_answers", bytes: 31_457_280, recordCount: 134 },
    { key: "configuration", bytes: 5_242_880, recordCount: 61 },
    { key: "activity_history", bytes: 15_728_640, recordCount: 2_418 },
  ],
};
const storageEntitlement: StorageEntitlement = {
  planKey: storageUsage.planKey,
  planName: storageUsage.planName,
  quotaBytes: storageUsage.quotaBytes,
  entitlementRole: storageUsage.entitlementRole,
  entitlementStatus: storageUsage.entitlementStatus,
};
const previewStorageEntitlement: StorageEntitlement = new URLSearchParams(window.location.search).get("storageTier") === "missing"
  ? { planKey: "unassigned", planName: "No tier assigned", quotaBytes: 0, entitlementRole: null, entitlementStatus: "missing" }
  : storageEntitlement;
let storageCleanupRules: StorageCleanupRule[] = [];

export function createPreviewResearchApi(): ResearchApiClient {
  return {
    getStorageEntitlement: async () => previewStorageEntitlement,
    listWorkspaces: async () => [workspace],
    createWorkspace: async (input) => ({ ...workspace, workspace_key: input.workspaceKey, name: input.name }),
    listProjects: async () => projects,
    createProject: async (_workspaceId, input) => {
      const project: Project = {
        id: crypto.randomUUID(), project_key: input.projectKey, name: input.name, description: input.description ?? null,
        research_question: input.researchQuestion ?? null, status: "active", created_at: now, updated_at: now,
        task_count: 0, run_count: 0, artifact_count: 0, evidence_count: 0, observation_count: 0, finding_count: 0,
      };
      projects = [project, ...projects];
      return project;
    },
    getProject: async (_workspaceId, projectId) => projects.find((item) => item.id === projectId) ?? projects[0]!,
    getStorageUsage: async () => storageUsage,
    listStorageCleanupRules: async () => storageCleanupRules,
    createStorageCleanupRule: async (_workspaceId, input) => {
      const rule: StorageCleanupRule = {
        id: crypto.randomUUID(), workspace_id: workspace.id,
        project_id: input.projectId ? String(input.projectId) : null,
        name: String(input.name), status: "draft", schedule: input.schedule ?? {},
        conditions: input.conditions ?? {}, actions: { deleteArtifacts: true, cascadeDerivedData: true },
        next_run_at: null, last_run_at: null, last_result: null, created_at: now, updated_at: now,
      };
      storageCleanupRules = [rule, ...storageCleanupRules];
      return { rule, executionEnabled: false };
    },
    previewStorageCleanupRule: async (_workspaceId, ruleId) => {
      const rule = storageCleanupRules.find((item) => item.id === ruleId);
      const conditions = rule?.conditions && typeof rule.conditions === "object" && !Array.isArray(rule.conditions)
        ? rule.conditions as Record<string, unknown> : {};
      const days = Number(conditions.olderThanDays ?? 90);
      return { artifactCount: Math.max(0, 420 - days), estimatedBytes: Math.max(0, 420 - days) * 180_000, oldestCapturedAt: "2026-01-12T00:00:00Z" };
    },
    getProjectDeletionImpact: async (_workspaceId, projectId) => {
      const project = projects.find((item) => item.id === projectId) ?? projects[0]!;
      const impact: ProjectDeletionImpact = {
        project_id: project.id, project_key: project.project_key, project_name: project.name,
        task_count: project.task_count, run_count: project.run_count ?? 0, artifact_count: project.artifact_count,
        external_object_count: 0, evidence_count: project.evidence_count ?? 0,
        observation_count: project.observation_count, finding_count: 0, question_count: questions.length,
        investigation_count: investigations.length, program_count: programs.length, policy_rule_count: policyRules.length,
      };
      return { impact, externalObjectsRetained: true };
    },
    deleteProject: async (_workspaceId, projectId) => {
      const preview = await createPreviewResearchApi().getProjectDeletionImpact(_workspaceId, projectId);
      projects = projects.filter((item) => item.id !== projectId);
      return { deletedProjectId: projectId, impact: preview.impact, externalObjectsRetained: true, orphanedSourceConnectionsRemoved: 0 };
    },
    listProjectPolicyRules: async () => policyRules,
    createProjectPolicyRule: async (_workspaceId, projectId, input) => {
      const rule = { id: crypto.randomUUID(), workspace_id: workspace.id, project_id: projectId,
        rule_key: String(input.ruleKey), name: String(input.name), description: input.description ? String(input.description) : null,
        decision_point: String(input.decisionPoint), status: String(input.status) as "active" | "disabled",
        sort_order: Number(input.sortOrder), conditions: input.conditions as ProjectPolicyRule["conditions"],
        actions: input.actions as ProjectPolicyRule["actions"], version: 1, created_at: now, updated_at: now };
      policyRules = [...policyRules, rule];
      return rule;
    },
    updateProjectPolicyRule: async (_workspaceId, _projectId, ruleId, input) => {
      policyRules = policyRules.map((rule) => rule.id === ruleId ? { ...rule, ...input,
        conditions: (input.conditions as ProjectPolicyRule["conditions"] | undefined) ?? rule.conditions,
        actions: (input.actions as ProjectPolicyRule["actions"] | undefined) ?? rule.actions,
        sort_order: input.sortOrder === undefined ? rule.sort_order : Number(input.sortOrder),
        decision_point: input.decisionPoint === undefined ? rule.decision_point : String(input.decisionPoint),
        status: input.status === undefined ? rule.status : String(input.status) as "active" | "disabled",
        version: rule.version + 1, updated_at: new Date().toISOString() } : rule);
      return policyRules.find((rule) => rule.id === ruleId)!;
    },
    deleteProjectPolicyRule: async (_workspaceId, _projectId, ruleId) => {
      const rule = policyRules.find((item) => item.id === ruleId)!;
      policyRules = policyRules.filter((item) => item.id !== ruleId);
      return { deletedRuleId: ruleId, version: rule.version + 1 };
    },
    reevaluateProjectPolicy: async () => ({ batchId: crypto.randomUUID(), artifactsQueued: artifacts.length, queueErrors: [] }),
    listSourceTypes: async () => sourceTypes,
    listInvestigationRecipes: async () => investigationRecipes,
    listInvestigations: async () => investigations,
    createInvestigation: async (_workspaceId, _projectId, input) => {
      const investigationId = crypto.randomUUID();
      const recipe = investigationRecipes.find((item) => item.recipe_key === String(input.recipeKey)) ?? investigationRecipes[0]!;
      const stepSources = recipe.recipe_key === "product-landscape" ? ["apple-app-store", "hacker-news"] : ["public-web", "hacker-news"];
      investigations = [{
        id: investigationId, parent_investigation_id: null, target_kind: String(input.targetKind),
        target_id: input.targetId ? String(input.targetId) : null, target_name: String(input.targetName),
        target_uri: input.targetUri ? String(input.targetUri) : null, status: "running", depth: 0,
        max_depth: Number(input.maxDepth ?? 2), recipe_key: recipe.recipe_key, recipe_version: recipe.version,
        recipe_name: recipe.name, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        steps: stepSources.map((source, index) => ({
          id: crypto.randomUUID(), step_key: source, name: source === "apple-app-store" ? "Find similar applications and reviews" : source === "hacker-news" ? "Find public discussion" : "Capture target source",
          source_type_key: source, status: "queued", step_order: index, required: true,
          collection_spec_id: crypto.randomUUID(), task_name: `${source}: ${String(input.targetName)}`,
          latest_run_status: "queued", latest_artifacts_created: 0, error_summary: null,
        })),
      }, ...investigations];
      return { investigationId, status: "running", tasks: [], queueErrors: [] };
    },
    listResearchPrograms: async () => programs,
    createResearchProgram: async (_workspaceId, _projectId, input) => {
      const programId = crypto.randomUUID();
      programs = [{
        id: programId, program_key: String(input.programKey), name: String(input.name),
        description: input.description ? String(input.description) : null, status: "active", mode: "continuous",
        seed_terms: input.seedTerms ?? [], seed_urls: input.seedUrls ?? [],
        discovery_policy: { follow_links: input.followLinks, max_depth: input.maxDepth },
        revisit_policy: { broad_interval: input.scanInterval }, budget: { max_pages_per_cycle: input.maxPagesPerCycle },
        source_count: Array.isArray(input.sources) ? input.sources.length : 0,
        task_count: Array.isArray(input.sources) && Array.isArray(input.seedTerms) ? input.sources.length * input.seedTerms.length : 0,
        frontier_count: 0, frontier_pending: 0, frontier_indexed: 0, last_frontier_fetch_at: null,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }, ...programs];
      return { programId, status: "active", taskCount: programs[0]!.task_count };
    },
    updateResearchProgram: async (_workspaceId, _projectId, programId, status) => {
      programs = programs.map((program) => program.id === programId ? { ...program, status, updated_at: new Date().toISOString() } : program);
      return { program: programs.find((program) => program.id === programId)! };
    },
    listDiscoveryFrontier: async (_workspaceId, _projectId, _programId, limit = 10, offset = 0) => ({
      items: frontier.slice(offset, offset + limit),
      pagination: { limit, offset, hasMore: frontier.length > offset + limit, total: frontier.length },
      summary: { total: frontier.length, pending: 2, indexed: 39, failed: 1 },
    }),
    listTasks: async () => tasks,
    createTask: async (_workspaceId, _projectId, input) => {
      const id = crypto.randomUUID();
      tasks = [{
        task_id: id, spec_key: String(input.queryKey), name: String(input.name), status: "active",
        schedule_type: String(input.scheduleType), schedule_expression: input.scheduleExpression ? String(input.scheduleExpression) : null,
        schedule_timezone: String(input.scheduleTimezone), next_run_at: null, source_type_key: String(input.sourceTypeKey),
        source_name: String(input.name), source_status: "configured", query_text: input.queryText ? String(input.queryText) : null,
        credential_ref: input.credentialRef ? String(input.credentialRef) : null, connection_configuration: input.configuration ?? {},
        query_definition: input.queryDefinition ?? {}, latest_run_id: null, latest_run_status: null, latest_run_requested_at: null,
        latest_run_finished_at: null, latest_records_seen: null, latest_artifacts_created: null, latest_error_summary: null,
      }, ...tasks];
      return {
        connection: { id: crypto.randomUUID(), source_type_key: String(input.sourceTypeKey), connection_key: String(input.connectionKey), name: String(input.name), status: "configured" },
        query: { id: crypto.randomUUID(), query_key: String(input.queryKey), name: `${input.name} query` },
        collectionSpec: { id, spec_key: String(input.queryKey), name: String(input.name), status: "active", schedule_type: String(input.scheduleType) },
      };
    },
    updateTask: async (_workspaceId, _projectId, taskId, input) => {
      tasks = tasks.map((task) => task.task_id === taskId ? {
        ...task,
        name: input.name ? String(input.name) : task.name,
        status: input.status ? String(input.status) : task.status,
        query_text: input.queryText !== undefined ? String(input.queryText) : task.query_text,
        schedule_type: input.scheduleType ? String(input.scheduleType) : task.schedule_type,
        schedule_expression: input.scheduleExpression === null ? null : input.scheduleExpression !== undefined ? String(input.scheduleExpression) : task.schedule_expression,
        credential_ref: input.credentialRef === null ? null : input.credentialRef !== undefined ? String(input.credentialRef) : task.credential_ref,
        connection_configuration: input.connectionConfiguration ?? task.connection_configuration,
        query_definition: input.queryDefinition ?? task.query_definition,
      } : task);
      return { task: tasks.find((task) => task.task_id === taskId)! };
    },
    deleteTask: async (_workspaceId, _projectId, taskId, confirmation) => {
      const task = tasks.find((item) => item.task_id === taskId);
      if (!task) throw new Error("collection_spec_not_found");
      if (task.name !== confirmation) throw new Error("collection_task_name_confirmation_mismatch");
      const taskRuns = runs.filter((run) => run.task_id === taskId);
      tasks = tasks.filter((item) => item.task_id !== taskId);
      runs = runs.filter((run) => run.task_id !== taskId);
      return { deletedTaskId: taskId, impact: { task_id: taskId, task_name: task.name, run_count: taskRuns.length, artifact_count: taskRuns.reduce((sum, run) => sum + run.artifacts_created, 0) }, artifactsRetained: true, orphanedQueryRemoved: true, orphanedSourceConnectionRemoved: true };
    },
    runTask: async (_workspaceId, _projectId, taskId) => {
      runs = [{
        id: crypto.randomUUID(), task_id: taskId, task_name: tasks.find((item) => item.task_id === taskId)?.name ?? "Collection task",
        source_type_key: tasks.find((item) => item.task_id === taskId)?.source_type_key ?? "manual-note", status: "queued",
        requested_at: new Date().toISOString(), started_at: null, finished_at: null, records_seen: 0, artifacts_created: 0,
        artifacts_updated: 0, errors_count: 0, error_summary: null, correlation_id: crypto.randomUUID(),
      }, ...runs];
      return { requestId: runs[0]!.correlation_id, status: "accepted" };
    },
    listRuns: async (_workspaceId, _projectId, limit = 20, offset = 0) => ({ items: runs.slice(offset, offset + limit), pagination: { limit, offset, hasMore: runs.length > offset + limit } }),
    listArtifacts: async (_workspaceId, _projectId, limit = 20, offset = 0) => ({ items: artifacts.slice(offset, offset + limit), pagination: { limit, offset, hasMore: artifacts.length > offset + limit } }),
    listConcepts: async (_workspaceId, _projectId, limit = 20, offset = 0) => ({ items: concepts.slice(offset, offset + limit), pagination: { limit, offset, hasMore: concepts.length > offset + limit } }),
    listObservations: async (_workspaceId, _projectId, limit = 30, offset = 0) => ({ items: observations.slice(offset, offset + limit), pagination: { limit, offset, hasMore: observations.length > offset + limit } }),
    listOpportunities: async (_workspaceId, _projectId, limit = 20, offset = 0) => ({ items: opportunities.slice(offset, offset + limit), pagination: { limit, offset, hasMore: opportunities.length > offset + limit } }),
    getOpportunity: async (_workspaceId, _projectId, opportunityId) => opportunities.find((item) => item.id === opportunityId) ?? opportunities[0]!,
    listQuestions: async (_workspaceId, _projectId, limit = 20, offset = 0) => ({ items: questions.slice(offset, offset + limit), pagination: { limit, offset, hasMore: questions.length > offset + limit } }),
    askQuestion: async (_workspaceId, _projectId, question) => {
      const id = crypto.randomUUID();
      questions = [{
        id, question_text: question, status: "answered", created_at: now, answered_at: now, answer_id: crypto.randomUUID(),
        answer_text: "The preview identified review analysis as the strongest evidence-backed starting point.",
        model_ref: "ollama/local-answer", confidence: 0.84,
      }, ...questions];
      return { questionId: id, status: "queued" };
    },
    getQuestion: async (_workspaceId, questionId): Promise<QuestionResult> => {
      const question = questions.find((item) => item.id === questionId) ?? questions[0]!;
      return {
        question,
        answer: question.answer_id ? { id: question.answer_id, answer_text: question.answer_text!, model_ref: question.model_ref!, confidence: question.confidence!, status: "ready" } : null,
        citations: [{ ordinal: 1, claim_text: "Review analysis is a recurring small-team pain point.",
          evidence_item_id: observations[0]!.evidence_item_id!, excerpt: observations[0]!.value_text,
          artifact_title: artifacts[0]!.title, canonical_url: artifacts[0]!.canonical_url }],
      };
    },
  };
}
