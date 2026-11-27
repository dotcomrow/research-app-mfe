import { Icon, type IconName } from "./signal-app";

export const GUIDED_SETUP_VERSION = 1;

export type GuidedSetupStage =
  | "workspace"
  | "project"
  | "task"
  | "evidence"
  | "review-evidence"
  | "rule"
  | "reevaluate"
  | "finding"
  | "review-finding"
  | "question"
  | "answer"
  | "complete";

export type GuidedSetupProgress = {
  version: number;
  active: boolean;
  stage: GuidedSetupStage;
  completed: boolean;
  workspaceId?: string;
  projectId?: string;
  taskId?: string;
  ruleId?: string;
  findingId?: string;
  questionId?: string;
};

export const defaultGuidedSetupProgress: GuidedSetupProgress = {
  version: GUIDED_SETUP_VERSION,
  active: false,
  stage: "workspace",
  completed: false,
};

export const GUIDED_PROJECT = {
  name: "Guided property inspection research",
  description: "Learn the research workflow using recurring customer feedback from property inspectors.",
  researchQuestion: "Which recurring property inspection workflow problems could support a focused product opportunity?",
};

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

type StageContent = {
  icon: IconName;
  eyebrow: string;
  title: string;
  body: string;
  action?: string;
  waiting?: boolean;
};

const content: Record<GuidedSetupStage, StageContent> = {
  workspace: { icon: "folder", eyebrow: "Guided setup · 1 of 10", title: "Create your research workspace", body: "Use the open form to create the private workspace that will own this tutorial's real records.", action: "Create workspace" },
  project: { icon: "folder", eyebrow: "Guided setup · 2 of 10", title: "Create the sample project", body: "Select the highlighted New project control. The form is prefilled with a focused question so you can see what good project scope looks like.", action: "New project" },
  task: { icon: "network", eyebrow: "Guided setup · 3 of 10", title: "Collect a known evidence sample", body: "Create the prefilled manual-note task and leave Run immediately selected. This produces a real collection run and artifact.", action: "Create task" },
  evidence: { icon: "pulse", eyebrow: "Guided setup · 4 of 10", title: "Signal is processing and checking the evidence", body: "This step completes only after the backend confirms a successful run, a fully analyzed artifact with a summary, extracted concepts, and evidence-linked complaint and feature-request observations.", waiting: true },
  "review-evidence": { icon: "report", eyebrow: "Guided setup · 5 of 10", title: "Review the captured evidence", body: "Open Evidence & signals and inspect the source, summary, concepts, and processing status before promoting anything.", action: "Review evidence" },
  rule: { icon: "more", eyebrow: "Guided setup · 6 of 10", title: "Create the tutorial promotion rule", body: "Open Rules & tuning and create the prefilled rule. This is one example: rules can combine the available evidence conditions, source types, scoring weights, and promotion behavior for any research domain. It deliberately promotes this controlled sample immediately; normal research should require independent sources.", action: "Create rule" },
  reevaluate: { icon: "pulse", eyebrow: "Guided setup · 7 of 10", title: "Re-evaluate the existing evidence", body: "Select Re-evaluate evidence. The backend will apply your new rule without recollecting the source.", action: "Re-evaluate evidence" },
  finding: { icon: "spark", eyebrow: "Guided setup · 8 of 10", title: "Signal is creating and checking the finding", body: "The tutorial is waiting for the promotion engine to return a titled finding with linked supporting evidence from your artifact.", waiting: true },
  "review-finding": { icon: "spark", eyebrow: "Guided setup · 8 of 10", title: "Inspect the promoted finding", body: "Open Findings, then inspect why the candidate was promoted and which evidence supports it.", action: "Review finding" },
  question: { icon: "report", eyebrow: "Guided setup · 9 of 10", title: "Ask the evidence a focused question", body: "Open Research answers and submit the prefilled question. The answer will be saved as a real record in this project.", action: "Ask evidence" },
  answer: { icon: "pulse", eyebrow: "Guided setup · 10 of 10", title: "Your cited answer is being prepared", body: "You can keep using the app. This step completes when the saved question has an answer and citations.", waiting: true },
  complete: { icon: "check", eyebrow: "Guided setup complete", title: "You created the complete research loop", body: "Your workspace now contains a project, collection task, processed evidence, promotion rule, finding, and saved research answer.", action: "Review the project" },
};

export function GuidedSetupPanel({ stage, onAction, onPause, onRestart }: {
  stage: GuidedSetupStage;
  onAction: () => void;
  onPause: () => void;
  onRestart: () => void;
}) {
  const item = content[stage];
  return <aside className="guided-setup-panel" aria-live="polite">
    <div className="guided-setup-head"><span><Icon name={item.icon}/></span><div><div className="section-kicker">{item.eyebrow}</div><strong>{item.title}</strong></div><button className="icon-button" onClick={onPause} aria-label="Pause guided setup"><Icon name="close"/></button></div>
    <p>{item.body}</p>
    <div className="guided-setup-actions">
      {item.waiting ? <span className="guided-wait"><i className="research-loading-spinner"/>Waiting for the backend…</span> : <button className="button primary" onClick={onAction}>{item.action}<Icon name="arrow"/></button>}
      {stage === "complete" ? <button className="button subtle" onClick={onRestart}>Run again</button> : null}
    </div>
  </aside>;
}

export function GuidedFormHint({ children }: { children: string }) {
  return <div className="guided-form-hint"><Icon name="spark"/><span><strong>Guided setup</strong>{children}</span></div>;
}
