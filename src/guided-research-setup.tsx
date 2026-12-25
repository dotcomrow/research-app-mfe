import { Icon, type IconName } from "./signal-app";

export const GUIDED_SETUP_VERSION = 1;
export const GUIDED_SETUP_STEP_COUNT = 18;

export type GuidedSetupStage =
  | "workspace"
  | "project"
  | "task"
  | "evidence"
  | "review-evidence"
  | "task-controls"
  | "rule"
  | "reevaluate"
  | "finding"
  | "review-finding"
  | "investigation"
  | "investigation-review"
  | "program"
  | "program-review"
  | "question"
  | "answer"
  | "workflows"
  | "preferences"
  | "complete";

export type GuidedSetupProgress = {
  version: number;
  active: boolean;
  stage: GuidedSetupStage;
  completed: boolean;
  acknowledgedStage?: GuidedSetupStage;
  actionStartedStage?: GuidedSetupStage;
  workspaceId?: string;
  projectId?: string;
  projectName?: string;
  taskId?: string;
  ruleId?: string;
  findingId?: string;
  investigationId?: string;
  programId?: string;
  questionId?: string;
};

export const defaultGuidedSetupProgress: GuidedSetupProgress = {
  version: GUIDED_SETUP_VERSION,
  active: false,
  stage: "workspace",
  completed: false,
};

export const GUIDED_PROJECT = {
  description: "Learn the research workflow using recurring customer feedback from property inspectors.",
  researchQuestion: "Which recurring property inspection workflow problems could support a focused product opportunity?",
};

const projectAdjectives = ["coastal", "bright", "quiet", "rapid", "signal", "open", "clear", "steady"];
const projectNouns = ["lantern", "harbor", "compass", "lookout", "current", "beacon", "trail", "scope"];

export function createGuidedProjectName(): string {
  const values = new Uint32Array(3);
  globalThis.crypto.getRandomValues(values);
  const adjective = projectAdjectives[values[0]! % projectAdjectives.length];
  const noun = projectNouns[values[1]! % projectNouns.length];
  const suffix = values[2]!.toString(36).padStart(6, "0").slice(-6);
  return `${adjective}-${noun}-${suffix}`;
}

export const GUIDED_TASK = {
  name: "Guided inspector feedback",
  value: `Property inspectors repeatedly say that moving photos from the field into the final report is broken and takes too long. They retype room names, lose notes, and use spreadsheets as a workaround.

Several small inspection companies wish the report builder would automatically group photos by property and room, keep captions with each image, and create a client-ready report before they leave the site.

Inspectors would like offline capture with automatic syncing because rural properties often have unreliable service. Teams say they would pay for a simple tool that removes this repeated administrative work.`,
};

export const GUIDED_RULE = {
  name: "Guided opportunity trigger",
  description: "Promote the guided sample when its complaint and requested feature are both present.",
};

export const GUIDED_QUESTION = "What recurring workflow problem is best supported by this project, what feature do inspectors request, and which evidence supports the conclusion?";

export const GUIDED_PROGRAM = {
  name: "Guided property-inspection monitor",
  description: "A bounded draft that demonstrates recurring research without starting an external scan during onboarding.",
  terms: "property inspection report software",
  sources: ["hacker-news"],
  scanInterval: "7d",
  followLinks: false,
  maxDepth: 0,
  maxPages: 3,
  startNow: false,
};

type StageContent = {
  icon: IconName;
  eyebrow: string;
  title: string;
  body: string;
  details: string[];
  readyWhen: string;
  progress: number;
  action?: string;
  waiting?: boolean;
};

const content: Record<GuidedSetupStage, StageContent> = {
  workspace: { icon: "folder", eyebrow: "Guided setup · 1 of 18", title: "Create your research workspace", body: "A workspace is the private access boundary that owns projects, evidence, findings, and answers.", details: ["Continue to the workspace form.", "Keep the suggested Suncoast Research name or choose a name that describes this private research area.", "Create the workspace; the tutorial will verify the saved record before advancing."], readyWhen: "The workspace appears in the selector above the page.", progress: 1, action: "Create workspace" },
  project: { icon: "folder", eyebrow: "Guided setup · 2 of 18", title: "Create the sample project", body: "The tutorial project keeps one focused question and all of the evidence created during this walkthrough together.", details: ["Continue to Research projects and look for the highlighted New project control.", "The form uses a unique repository-style project name so it will not collide with an existing project.", "Review the supplied description and primary research question, then create the project without removing that scope."], readyWhen: "The generated tutorial project is selected as the active project.", progress: 2, action: "New project" },
  task: { icon: "network", eyebrow: "Guided setup · 3 of 18", title: "Collect a known evidence sample", body: "A collection task defines the source, query or content, schedule, and whether the first run starts immediately.", details: ["Continue to Collection tasks and select the highlighted New task control.", "Use the supplied manual note; it contains a complaint, workaround, requested features, and willingness to pay.", "Leave Run immediately selected, then create the task so Signal can collect a predictable artifact."], readyWhen: "A successful run has seen the source and created or updated an artifact.", progress: 3, action: "Create task" },
  evidence: { icon: "pulse", eyebrow: "Guided setup · 4 of 18", title: "Signal is processing and checking the evidence", body: "Collection is only the first half of this step. Signal must also analyze the captured artifact before later rules can use it.", details: ["The collection service saves the manual note as a durable artifact.", "The processing service creates a summary, extracts concepts, and classifies evidence-linked observations.", "You can continue using the app; the tutorial checks the backend and advances only when all required records are complete."], readyWhen: "The run succeeded and the artifact has a summary, concepts, a complaint, and a feature request with evidence.", progress: 4, waiting: true },
  "review-evidence": { icon: "report", eyebrow: "Guided setup · 5 of 18", title: "Review the captured evidence", body: "Before promoting anything, verify that the durable source and its extracted signals actually represent the material you supplied.", details: ["Continue to Evidence & signals and inspect the highlighted evidence area.", "Confirm the processing status is complete and read the generated summary.", "Review the extracted concepts and the complaint and feature-request observations before trusting downstream findings."], readyWhen: "You can explain what was captured and which signals were extracted from it.", progress: 5, action: "Review evidence" },
  "task-controls": { icon: "network", eyebrow: "Guided setup · 6 of 18", title: "Understand task sources, schedules, and controls", body: "Collection tasks can be edited, paused, activated, run on demand, or safely deleted while their durable artifacts remain available.", details: ["Review the task card and its run history on Collection tasks.", "Use Edit for JSON, XML, or text APIs, authenticated websites, video transcripts, schedules, and Vault references.", "Any task can add an OpenWebUI extraction prompt that returns text or validated JSON without replacing its raw source.", "Notice Pause, Activate, Run now, and Delete. The tutorial does not change or delete its working sample."], readyWhen: "You know where to change a task and how manual, interval, and cron schedules differ.", progress: 6, action: "Review task controls" },
  rule: { icon: "more", eyebrow: "Guided setup · 7 of 18", title: "Create the tutorial promotion rule", body: "Rules decide when isolated observations have enough support to become a scored finding. They can be adjusted for any research domain and any available evidence conditions.", details: ["Continue to Rules & tuning and select the highlighted New rule control.", "Review the prefilled complaint, feature-request, source, weight, score-cap, and immediate-promotion settings.", "Save the rule. Immediate promotion is appropriate for this controlled tutorial; normal research should usually require repeated, independent sources."], readyWhen: "Guided opportunity trigger is saved as an active project rule.", progress: 7, action: "Create rule" },
  reevaluate: { icon: "pulse", eyebrow: "Guided setup · 8 of 18", title: "Re-evaluate the existing evidence", body: "A new rule does not require recollecting the source. Re-evaluation applies the current project policy to artifacts that are already analyzed.", details: ["Stay on Rules & tuning and locate the highlighted Re-evaluate evidence control.", "Start re-evaluation once; the backend queues the existing analyzed artifact.", "Wait while the promotion engine applies the new rule and creates the finding."], readyWhen: "The analyzed artifact has been queued successfully for policy evaluation.", progress: 8, action: "Re-evaluate evidence" },
  finding: { icon: "spark", eyebrow: "Guided setup · 9 of 18", title: "Signal is creating and checking the finding", body: "The promotion engine is evaluating the evidence and must return a usable finding rather than only a score.", details: ["Signal applies the saved project rule to the analyzed artifact.", "The tutorial verifies that the result has a title and linked supporting evidence.", "You can keep using the app while the backend finishes; this step advances automatically."], readyWhen: "A titled finding exists and its supporting evidence can be opened.", progress: 9, waiting: true },
  "review-finding": { icon: "spark", eyebrow: "Guided setup · 10 of 18", title: "Inspect the promoted finding", body: "A finding is a traceable candidate, not an automatic product decision. Its score and claims must remain explainable from evidence.", details: ["Continue to Findings and open the highlighted guided finding.", "Read why it was promoted and inspect the supporting evidence excerpts.", "Confirm that the evidence points back to the artifact you reviewed in the previous step."], readyWhen: "You can explain the finding and identify the evidence that supports it.", progress: 10, action: "Review finding" },
  investigation: { icon: "search", eyebrow: "Guided setup · 11 of 18", title: "Turn the finding into a bounded investigation", body: "An investigation applies a reusable research recipe to a finding, observation, artifact, entity, or topic while preserving lineage to the original result.", details: ["Open the guided finding and select Start investigation.", "Review the recipe, target type, target name, optional URL, and maximum recursion depth.", "The tutorial creates a planned one-level investigation. Its child tasks stay paused so onboarding cannot start an open-ended external search."], readyWhen: "A planned investigation exists with traceable child research tasks.", progress: 11, action: "Start investigation" },
  "investigation-review": { icon: "search", eyebrow: "Guided setup · 12 of 18", title: "Review the investigation plan", body: "The Investigations page shows the chosen recipe, recursion limit, target lineage, child tasks, run state, artifact counts, and errors.", details: ["Inspect each generated step and its source type.", "Planned tasks can be activated or run from Collection tasks when you are ready to spend the collection budget.", "Use deeper levels only when child results should be allowed to generate another bounded investigation."], readyWhen: "You can explain what the recipe will collect and why the depth is bounded.", progress: 12, action: "Review investigation" },
  program: { icon: "watch", eyebrow: "Guided setup · 13 of 18", title: "Create a safe continuous research program", body: "Continuous scanning turns proven searches into scheduled monitoring with explicit sources, seed terms, link depth, and per-cycle limits.", details: ["Open Continuous scanning and create the prefilled tutorial program.", "The sample uses one source, one seed term, no link following, a weekly interval, and a three-page budget.", "Start immediately remains off, so the real program and its scheduled task are created in a draft state without contacting an external source."], readyWhen: "The bounded draft program and its paused scheduled task are saved.", progress: 13, action: "Create draft program" },
  "program-review": { icon: "watch", eyebrow: "Guided setup · 14 of 18", title: "Review continuous scanning controls", body: "Programs maintain a durable crawl frontier and can be resumed, paused, stopped, and inspected without losing previously collected evidence.", details: ["Review sources, scheduled scans, pending and indexed URLs, and the Resume or Stop controls.", "Open crawl activity to see paginated URL status, retry attempts, failures, and next visits when public-web discovery is enabled.", "Leave the tutorial program in draft until you intentionally choose to resume it."], readyWhen: "You know how to inspect activity and control the program's collection budget.", progress: 14, action: "Review program controls" },
  question: { icon: "report", eyebrow: "Guided setup · 15 of 18", title: "Ask the evidence a focused question", body: "Research Answers synthesizes this project's collected evidence and saves the result with citations; it is not a general web-search prompt.", details: ["Continue to Research answers and find the highlighted Ask evidence form.", "Review the prefilled question about the recurring workflow problem and requested feature.", "Submit it once. The question becomes a durable project record while the answer is prepared."], readyWhen: "The saved question is processing and is linked to this guided project.", progress: 15, action: "Ask evidence" },
  answer: { icon: "pulse", eyebrow: "Guided setup · 16 of 18", title: "Your cited answer is being prepared", body: "Signal is retrieving the project's evidence and preparing a saved answer that must include citations.", details: ["The answer runs in the background, so the rest of the app remains usable.", "The tutorial checks both the answer text and its evidence citations.", "When both are complete, the Workflows review opens automatically."], readyWhen: "The saved answer contains readable text and at least one evidence citation.", progress: 16, waiting: true },
  workflows: { icon: "spark", eyebrow: "Guided setup · 17 of 18", title: "Explore the workflow builder and saved actions", body: "Workflows can process project records through multiple connected stages, or start from a saved result, a saved finding, or an authenticated GraphQL request.", details: ["Open Workflow builder, inspect the input and output of each processing step, then use Continue with this output to connect another step. Run preview to see record counts without sending anything.", "Open the Saved result tab to preview a browser notification with the evidence you collected. Preview shows the message before you choose to send a test.", "Open Saved finding to see how matches from your project evidence refine an investigation and how its outcome feeds a notification.", "Open API request to see the trigger, the web-service block, and how a JSON response field becomes a workflow output.", "Expand GraphQL integration guide for the exact endpoint, authentication, request variables, and run result. A draft is enough to explore the screen."], readyWhen: "You can find the saved finding workflow, the GraphQL examples, and the run histories.", progress: 17, action: "Review Workflows" },
  preferences: { icon: "more", eyebrow: "Guided setup · 18 of 18", title: "Set your research preferences", body: "Preferences control guide visibility and separate font sizes for navigation, research content, and focused dialogs.", details: ["Open Preferences from the profile menu; it is intentionally not a project navigation item.", "Choose readable interface, content, and dialog sizes. These settings are stored through the shell for your user.", "Guided setup can be hidden permanently and restored later from the same page."], readyWhen: "The app is readable for you and you know how to restore or dismiss Research help.", progress: 18, action: "Review preferences" },
  complete: { icon: "check", eyebrow: "Guided setup complete", title: "You created the complete research loop", body: "The walkthrough produced real, reusable records rather than a simulated example.", details: ["Your workspace contains a scoped project, managed collection task, processed evidence, extracted signals, a policy rule, and an evidence-backed finding.", "The project also contains a bounded planned investigation, a safe draft continuous program, and a cited research answer.", "You reviewed schedules, JSON/XML/text APIs, authenticated websites, video transcripts, optional OpenWebUI extraction, investigation depth, program budgets, activity history, and personal preferences without performing destructive cleanup."], readyWhen: "You can return to any section to inspect, run, refine, pause, or safely remove the records you created.", progress: 18, action: "Review the project" },
};

export function GuidedSetupDialog({ stage, onContinue, onHide }: {
  stage: GuidedSetupStage;
  onContinue: () => void;
  onHide: () => void;
}) {
  const item = content[stage];
  return <div className="modal-layer walkthrough-layer">
    <section className="research-dialog modal-open walkthrough-dialog guided-setup-dialog" role="dialog" aria-modal="true" aria-labelledby="guided-setup-dialog-title">
      <header className="walkthrough-head">
        <div className="walkthrough-title-row">
          <span className="walkthrough-icon"><Icon name={item.icon}/></span>
          <div><div className="section-kicker">{item.eyebrow}</div><h2 id="guided-setup-dialog-title">{item.title}</h2></div>
          <button className="icon-button" onClick={onHide} aria-label="Hide guided setup"><Icon name="close"/></button>
        </div>
        <p>{item.body}</p>
        <div className="walkthrough-progress" aria-label={`Guided setup step ${item.progress} of ${GUIDED_SETUP_STEP_COUNT}`}><span style={{ width: `${(item.progress / GUIDED_SETUP_STEP_COUNT) * 100}%` }}/></div>
        <small>Step {item.progress} of {GUIDED_SETUP_STEP_COUNT}</small>
      </header>
      <div className="walkthrough-body" tabIndex={0} aria-label={`${item.title} guided setup content`}>
        <h3>What happens next</h3>
        <ol>{item.details.map((detail) => <li key={detail}><span>{detail}</span></li>)}</ol>
        <div className="walkthrough-check"><Icon name="check"/><span><strong>Ready when</strong>{item.readyWhen}</span></div>
      </div>
      <footer className="walkthrough-actions">
        <button className="button subtle" onClick={onHide}>Hide guide</button>
        <div><button className="button primary" onClick={onContinue}>{stage === "complete" ? "Review the project" : item.waiting ? "Continue and watch progress" : "Continue and show me where"}<Icon name="arrow"/></button></div>
      </footer>
    </section>
  </div>;
}

export function GuidedSetupPanel({ stage, actionStarted = false, onAction, onHide, onRestart }: {
  stage: GuidedSetupStage;
  actionStarted?: boolean;
  onAction: () => void;
  onHide: () => void;
  onRestart: () => void;
}) {
  const item = content[stage];
  const reviewStages: GuidedSetupStage[] = ["review-evidence", "task-controls", "review-finding", "investigation-review", "program-review", "workflows", "preferences"];
  const actionLabel = actionStarted && reviewStages.includes(stage) ? "Continue after review" : item.action;
  return <aside className="guided-setup-panel" aria-live="polite">
    <div className="guided-setup-head"><span><Icon name={item.icon}/></span><div><div className="section-kicker">{item.eyebrow}</div><strong>{item.title}</strong></div><button className="icon-button" onClick={onHide} aria-label="Hide guided setup"><Icon name="close"/></button></div>
    <p>{item.body}</p>
    <div className="guided-setup-actions">
      {item.waiting ? <span className="guided-wait"><i className="research-loading-spinner"/>Waiting for the backend…</span> : <button className="button primary" onClick={onAction}>{actionLabel}<Icon name="arrow"/></button>}
      {stage === "complete" ? <button className="button subtle" onClick={onRestart}>Run again</button> : null}
      <button className="button subtle guided-hide" onClick={onHide}>Hide guide</button>
    </div>
  </aside>;
}

export function GuidedFormHint({ children }: { children: string }) {
  return <div className="guided-form-hint"><Icon name="spark"/><span><strong>Guided setup</strong>{children}</span></div>;
}
