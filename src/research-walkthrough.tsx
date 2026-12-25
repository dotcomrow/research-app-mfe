import type { ReactNode } from "react";
import { Icon, type IconName, type ResearchView } from "./signal-app";

export const RESEARCH_WALKTHROUGH_VERSION = 1;

export type ResearchWalkthroughProgress = {
  version: number;
  step: number;
  completed: boolean;
  dismissed: boolean;
};

type WalkthroughStep = {
  eyebrow: string;
  title: string;
  summary: string;
  icon: IconName;
  view?: ResearchView;
  actionLabel?: string;
  body: ReactNode;
};

const steps: WalkthroughStep[] = [
  {
    eyebrow: "Start here",
    title: "Understand the research loop",
    summary: "Suncoast Signal turns repeated source material into traceable evidence, observations, findings, and cited answers.",
    icon: "overview",
    view: "overview",
    actionLabel: "Open the overview",
    body: <>
      <p>The application is designed as a loop, not a one-time search. You define a focused project, collect material from one or more sources, inspect what the system extracted, tune the promotion rules, and run the tasks again until several independent pieces of evidence support something useful.</p>
      <ol>
        <li><strong>Workspace</strong><span>Your private research area and its access boundary.</span></li>
        <li><strong>Project</strong><span>One decision, market, product, customer problem, competitor set, or research question.</span></li>
        <li><strong>Collection task</strong><span>A source, search or input, and optional schedule that produces source records.</span></li>
        <li><strong>Artifact and observation</strong><span>The captured source plus the complaints, requests, strengths, entities, and other signals extracted from it.</span></li>
        <li><strong>Finding</strong><span>An opportunity promoted only after your rules see enough converging evidence.</span></li>
        <li><strong>Investigation</strong><span>A bounded, recipe-driven set of child tasks that follows up on a result without losing its lineage.</span></li>
        <li><strong>Continuous program</strong><span>A scheduled and budgeted monitor that revisits useful sources and maintains a crawl frontier.</span></li>
        <li><strong>Research answer</strong><span>A question answered from collected evidence with citations back to the source material.</span></li>
      </ol>
      <div className="walkthrough-callout"><strong>The key principle</strong><span>A single exciting quote is a lead. Repeated evidence from multiple sources is a finding.</span></div>
    </>,
  },
  {
    eyebrow: "Step 1 · Scope",
    title: "Create a workspace and a focused project",
    summary: "Start with a decision you can act on, not a broad topic that can never be finished.",
    icon: "folder",
    view: "projects",
    actionLabel: "Open research projects",
    body: <>
      <p>A workspace can contain many projects. A project should hold one coherent body of evidence so its counts, concepts, findings, and answers remain meaningful.</p>
      <div className="walkthrough-grid">
        <div><strong>Good project question</strong><span>“Which recurring property-inspection problems could support a focused paid product for small operators?”</span></div>
        <div><strong>Too broad</strong><span>“What software should we build?” This mixes audiences, problems, and evidence that should be evaluated separately.</span></div>
      </div>
      <h3>What to enter</h3>
      <ul>
        <li><strong>Name:</strong> a short label that will still make sense when you have ten projects.</li>
        <li><strong>Description:</strong> the audience, market, or decision boundary.</li>
        <li><strong>Primary research question:</strong> what you hope the evidence will help you decide.</li>
      </ul>
      <div className="walkthrough-check"><Icon name="check"/><span>You are ready to continue when the correct workspace and project appear in the selectors above the page.</span></div>
    </>,
  },
  {
    eyebrow: "Step 2 · Collect",
    title: "Configure the first collection task",
    summary: "A task tells Signal where to look, what to collect, and whether the collection should repeat.",
    icon: "network",
    view: "sources",
    actionLabel: "Open collection tasks",
    body: <>
      <p>Begin with a small task whose results you can recognize. This proves the full path before you create many scheduled searches.</p>
      <h3>Choose the source deliberately</h3>
      <ul>
        <li><strong>Manual note:</strong> paste an interview, support note, review sample, or other known text. This is the fastest end-to-end test.</li>
        <li><strong>Public URL or feed:</strong> collect a specific public page or continuously changing feed.</li>
        <li><strong>Marketplace or community connector:</strong> search a supported public source such as app reviews or community discussion.</li>
      </ul>
      <h3>Configure the task</h3>
      <ul>
        <li>Use a name that identifies both the source and the purpose.</li>
        <li>Keep the initial query narrow enough to judge whether the results are relevant.</li>
        <li>Select <strong>Manual</strong> while testing; use an interval or cron schedule only after the results are useful.</li>
        <li>Enable <strong>Run immediately</strong> for the first task so you can watch the pipeline.</li>
      </ul>
      <div className="walkthrough-callout"><strong>Recommended first test</strong><span>Create a manual-note task containing several real complaints, requested features, strengths, or workarounds. Signal language such as “broken,” “wish,” “would like,” and “workaround” helps verify classification.</span></div>
    </>,
  },
  {
    eyebrow: "Step 3 · Configure",
    title: "Use flexible sources and manage task lifecycle",
    summary: "Collection tasks support simple notes, source connectors, public REST or GraphQL APIs, schedules, and safe lifecycle controls.",
    icon: "network",
    view: "sources",
    actionLabel: "Open task controls",
    body: <>
      <p>After the first manual-note test, edit or create tasks for the sources your research actually needs. Every task keeps its connection, query, schedule, runs, durable raw artifacts, and optional AI extraction provenance separate.</p>
      <h3>Flexible public APIs</h3>
      <ul>
        <li><strong>Request:</strong> configure endpoint, REST or GraphQL, method, parameters, headers, variables, and JSON body.</li>
        <li><strong>Response format:</strong> detect or select JSON, XML, or plain text. JSON and XML support dot-path record mapping; unstructured text becomes a complete source artifact.</li>
        <li><strong>Authentication:</strong> reference a flat Vault secret for bearer, API-key, basic, or OAuth client-credentials access. Secret values are never stored in the task.</li>
        <li><strong>Response mapping:</strong> identify the records array plus ID, title, URL, content, and publication-date paths; optionally validate with JSON Schema.</li>
        <li><strong>Pagination and limits:</strong> choose page, offset, or cursor pagination and cap pages plus delay so one run cannot expand without bounds.</li>
      </ul>
      <h3>Authenticated websites, video, and AI extraction</h3>
      <ul>
        <li><strong>Websites:</strong> use the same Vault-backed bearer, API-key, basic, or OAuth client-credentials options when a page is not anonymous.</li>
        <li><strong>Video or audio:</strong> paste an existing transcript, fetch VTT/SRT/text/JSON/XML, call a URL-capable transcription service, or use OpenWebUI speech-to-text for a direct media file.</li>
        <li><strong>OpenWebUI extraction:</strong> add a task-specific prompt and choose text or JSON output. The raw source remains immutable while the extracted result feeds concepts, observations, summaries, and findings.</li>
      </ul>
      <h3>Task lifecycle</h3>
      <ul>
        <li><strong>Edit:</strong> change the name, query, source configuration, credential reference, or schedule.</li>
        <li><strong>Pause or activate:</strong> stop future scheduled work without losing history.</li>
        <li><strong>Run now:</strong> queue one immediate run for an active task.</li>
        <li><strong>Delete:</strong> remove the task only after exact-name confirmation; collected artifacts and evidence remain available.</li>
      </ul>
      <div className="walkthrough-callout"><strong>Scheduling</strong><span>Use Manual while validating relevance, Interval for simple recurring work, and Cron only when an exact calendar schedule matters.</span></div>
    </>,
  },
  {
    eyebrow: "Step 4 · Run",
    title: "Run the task and verify collection",
    summary: "Do not judge the idea yet. First prove that the task collected and processed the material you intended.",
    icon: "pulse",
    view: "sources",
    actionLabel: "View task and run status",
    body: <>
      <p>Use <strong>Run now</strong> for a manual test. The task queues a collection run; processing can continue after the collection itself succeeds.</p>
      <h3>Read the status in this order</h3>
      <ol>
        <li><strong>Task status</strong><span>Active tasks can run; paused tasks retain their history but do not run.</span></li>
        <li><strong>Run status</strong><span>Queued and running mean work is still in progress. Succeeded means collection finished. A failure should include an error summary.</span></li>
        <li><strong>Records seen</strong><span>How much source material the connector examined.</span></li>
        <li><strong>Artifacts created</strong><span>How many durable source records entered the project.</span></li>
      </ol>
      <div className="walkthrough-grid">
        <div><strong>Zero records seen</strong><span>Check the URL, search text, source availability, and connector configuration.</span></div>
        <div><strong>Records but no artifacts</strong><span>The source may be duplicative, filtered, unsupported, or already captured.</span></div>
      </div>
      <div className="walkthrough-check"><Icon name="check"/><span>Continue when at least one successful run created an artifact.</span></div>
    </>,
  },
  {
    eyebrow: "Step 5 · Monitor",
    title: "Turn a proven search into continuous scanning",
    summary: "Continuous programs revisit useful sources under explicit frequency, link-depth, and page budgets.",
    icon: "watch",
    view: "programs",
    actionLabel: "Open continuous scanning",
    body: <>
      <p>Create a continuous program only after a smaller task has shown that its source and query produce relevant material. Programs create scheduled tasks, preserve a durable frontier of discovered URLs, and revisit sources until paused or stopped.</p>
      <h3>Keep the program bounded</h3>
      <ul>
        <li><strong>Seed terms and URLs:</strong> begin with a narrow topic or known site rather than an entire market.</li>
        <li><strong>Sources:</strong> choose only the connectors needed for this program.</li>
        <li><strong>Scan interval:</strong> match how quickly the source changes; faster is not automatically better.</li>
        <li><strong>Link depth and page budget:</strong> control how far public-web discovery may expand during each cycle.</li>
        <li><strong>Start immediately:</strong> leave it off to create a draft whose scheduled tasks stay paused until reviewed.</li>
      </ul>
      <p>Use <strong>View crawl activity</strong> to inspect paginated URLs, pending and indexed counts, retry attempts, failures, and next visits. Resume, pause, or stop the program from its card.</p>
      <div className="walkthrough-check"><Icon name="check"/><span>A continuous program is ready only when you can state its source boundary, cadence, depth, and maximum work per cycle.</span></div>
    </>,
  },
  {
    eyebrow: "Step 6 · Verify",
    title: "Inspect evidence and extracted signals",
    summary: "Confirm that captured sources are relevant before relying on concepts, observations, findings, or answers.",
    icon: "report",
    view: "signals",
    actionLabel: "Open evidence and signals",
    body: <>
      <p>Every artifact is a durable capture of source material. Processing adds summaries, concepts, classifications, and confidence without replacing the source record.</p>
      <h3>What to check</h3>
      <ul>
        <li><strong>Title and source:</strong> confirm the artifact belongs in this project.</li>
        <li><strong>Processing status:</strong> wait for ready or succeeded before expecting all derived data.</li>
        <li><strong>Summary:</strong> verify it represents the source rather than an unrelated section or navigation text.</li>
        <li><strong>Concept frequency:</strong> repeated terms help expose themes, but frequency alone does not prove an opportunity.</li>
        <li><strong>Source link:</strong> use it when you need to verify context or quote accuracy.</li>
      </ul>
      <p>If the evidence is noisy, fix the task query or source selection before collecting more. A larger irrelevant dataset makes every later step slower and less trustworthy.</p>
      <div className="walkthrough-callout"><strong>Investigations</strong><span>Use “Investigate” on a promising artifact or observation to create bounded follow-up research with lineage back to the original result.</span></div>
    </>,
  },
  {
    eyebrow: "Step 7 · Tune",
    title: "Configure the rules that promote findings",
    summary: "Rules decide when observations become an interesting, scored opportunity instead of remaining isolated signals.",
    icon: "more",
    view: "preferences",
    actionLabel: "Open rules and tuning",
    body: <>
      <p>Signal keeps raw observations visible even when they do not meet a promotion rule. That separation lets you make the threshold stricter without losing evidence.</p>
      <p>Rules are project-owned and editable. The property-inspection tutorial uses complaints and feature requests for a predictable example, but another project can promote from strengths, source diversity, ratings, engagement, source types, or any other evidence signal exposed by its rules engine.</p>
      <h3>How a rule works</h3>
      <ul>
        <li><strong>Conditions:</strong> combine the evidence signals exposed by the engine, including complaints, feature requests, strengths, independent sources, ratings, engagement, and source types.</li>
        <li><strong>Weights:</strong> points contributed by each complaint, request, and source. Higher weights make that evidence type matter more.</li>
        <li><strong>Maximum contribution:</strong> prevents one rule or one abundant signal type from overwhelming the score.</li>
        <li><strong>Priority and order:</strong> determine how rules are evaluated and revisited.</li>
        <li><strong>Immediate promotion:</strong> use sparingly for conditions that are independently strong enough to create a finding below the normal threshold.</li>
      </ul>
      <div className="walkthrough-grid">
        <div><strong>Start conservative</strong><span>Require repeated complaints or requests and more than one source. This reduces attractive false positives.</span></div>
        <div><strong>Then re-evaluate</strong><span>After changing a rule, use “Re-evaluate evidence.” You do not need to recollect the same sources.</span></div>
      </div>
      <div className="walkthrough-callout"><strong>Important</strong><span>A rule changes promotion and scoring; it does not improve bad source material. Fix collection quality first.</span></div>
    </>,
  },
  {
    eyebrow: "Step 8 · Discover",
    title: "Review findings and follow the evidence",
    summary: "A finding is a candidate worth investigating—not an automatic product decision.",
    icon: "spark",
    view: "opportunities",
    actionLabel: "Open findings",
    body: <>
      <p>The Findings page separates promoted candidates from supporting observations. Review both so you can see what crossed the rule threshold and what is still accumulating.</p>
      <h3>Evaluate a finding</h3>
      <ul>
        <li><strong>Score and reasons:</strong> identify which rules and evidence types caused promotion.</li>
        <li><strong>Evidence count:</strong> more is useful only when the items are genuinely independent and relevant.</li>
        <li><strong>Source diversity:</strong> the same claim repeated by several sites can still originate from one source.</li>
        <li><strong>Evidence excerpts:</strong> read the actual language and open the source when context matters.</li>
        <li><strong>Investigate opportunity:</strong> open the complete evidence set, then start a follow-up investigation if the candidate deserves deeper research.</li>
      </ul>
      <div className="walkthrough-check"><Icon name="check"/><span>An interesting finding should be explainable in one sentence and defensible with several cited pieces of evidence.</span></div>
    </>,
  },
  {
    eyebrow: "Step 9 · Investigate",
    title: "Expand a result with a bounded investigation",
    summary: "Investigation recipes generate traceable child tasks for deeper research around a finding, observation, artifact, entity, or topic.",
    icon: "search",
    view: "investigations",
    actionLabel: "Open investigations",
    body: <>
      <p>Start from <strong>Investigate opportunity</strong>, an artifact's <strong>Investigate</strong> action, an observation, or <strong>New investigation</strong>. Starting from an existing result preserves the strongest lineage because the target ID and source URL are carried into the plan.</p>
      <h3>Configure the plan</h3>
      <ul>
        <li><strong>Research recipe:</strong> selects reusable steps such as similar products, reviews, pricing, complaints, strengths, or public discussion.</li>
        <li><strong>Target type and name:</strong> state what the recipe is researching and preserve the link to its originating record.</li>
        <li><strong>Target URL:</strong> anchor the investigation to a known public source when one exists.</li>
        <li><strong>Maximum depth:</strong> zero stays on this target; one permits one child level; deeper values allow recursive expansion and should be used carefully.</li>
        <li><strong>Run immediately:</strong> turn it off to inspect the generated plan before its child tasks contact external sources.</li>
      </ul>
      <p>The Investigations page shows every generated step, source type, run state, artifact count, error, depth, and parent relationship. Planned child tasks can be activated from Collection tasks.</p>
      <div className="walkthrough-callout"><strong>Use investigations to test a finding</strong><span>Look for independent confirmation, alternatives, contradictory evidence, pricing, and whether the pain exists beyond the original source.</span></div>
    </>,
  },
  {
    eyebrow: "Step 10 · Ask",
    title: "Ask focused questions of the collected evidence",
    summary: "Research Answers synthesizes the project’s evidence; it is not a general-purpose web search or unsupported brainstorming tool.",
    icon: "report",
    view: "reports",
    actionLabel: "Open research answers",
    body: <>
      <p>Ask questions after relevant artifacts have finished processing. Answers are saved to your research history and should include citations that let you verify the claims.</p>
      <div className="walkthrough-grid">
        <div><strong>Strong question</strong><span>“Which complaints recur across independent sources, what workarounds are users using, and which requested features appear alongside them?”</span></div>
        <div><strong>Weak question</strong><span>“What is the best business?” It is too broad and asks the system to invent criteria not grounded in the project.</span></div>
      </div>
      <h3>Use the answer safely</h3>
      <ul>
        <li>Read the evidence limitation if the project does not contain enough support.</li>
        <li>Open citations and verify important claims in context.</li>
        <li>Ask a narrower follow-up question when an answer combines unrelated themes.</li>
        <li>Treat the answer as a synthesis of the current project, not proof that no contradictory evidence exists elsewhere.</li>
      </ul>
    </>,
  },
  {
    eyebrow: "Step 11 · Personalize",
    title: "Set preferences and understand safe cleanup",
    summary: "The profile-menu Preferences page controls guide visibility and readable type; destructive actions require explicit confirmation.",
    icon: "more",
    view: "settings",
    actionLabel: "Open preferences",
    body: <>
      <p>Open Preferences from the profile menu. Interface, research-content, and dialog font sizes are independent so dense evidence can be enlarged without making every navigation control oversized.</p>
      <ul>
        <li><strong>Guided setup:</strong> hide it permanently when finished and restore it from Preferences later.</li>
        <li><strong>Project deletion:</strong> shows the impact first and requires an exact project-name match. It removes project database records but retains explicitly identified external objects.</li>
        <li><strong>Task deletion:</strong> removes the task definition and schedule while retaining already collected artifacts and evidence.</li>
        <li><strong>Program stop:</strong> ends future continuous scans without silently removing prior research.</li>
        <li><strong>Pagination:</strong> use older-result pages and crawl-activity pages instead of loading an entire history at once.</li>
      </ul>
      <div className="walkthrough-check"><Icon name="check"/><span>Use pause or draft states when you may resume work. Use deletion only when the impact dialog matches what you intend to remove.</span></div>
    </>,
  },
  {
    eyebrow: "Step 12 · Repeat",
    title: "Run, refine, and expand until the signal is useful",
    summary: "The normal outcome of an early run is a better next task—not necessarily an immediate finding.",
    icon: "watch",
    view: "programs",
    actionLabel: "Open continuous scanning",
    body: <>
      <p>Return to collection after every review. Narrow noisy queries, add a genuinely independent source, schedule useful tasks, and use follow-up investigations to test promising results.</p>
      <h3>A practical operating cycle</h3>
      <ol>
        <li><strong>Collect a small batch</strong><span>Confirm relevance and processing quality.</span></li>
        <li><strong>Inspect observations</strong><span>Look for recurring pain, requests, workarounds, strengths, and willingness to pay.</span></li>
        <li><strong>Tune carefully</strong><span>Adjust rules only when you can explain why the current threshold is too strict or too permissive.</span></li>
        <li><strong>Add independent evidence</strong><span>Use another source or an investigation rather than repeating the same query everywhere.</span></li>
        <li><strong>Review findings and ask questions</strong><span>Use citations to validate what the system promoted or summarized.</span></li>
        <li><strong>Schedule only useful work</strong><span>Continuous programs and intervals should maintain a proven research path, not create unbounded noise.</span></li>
      </ol>
      <div className="walkthrough-callout"><strong>You are finished when</strong><span>You can explain the finding, show the independent evidence behind it, identify important uncertainty, and decide the next action—investigate, monitor, reject, or validate outside the app.</span></div>
    </>,
  },
  {
    eyebrow: "Step 13 · Automate",
    title: "Build a workflow that processes its own results",
    summary: "Choose what starts the workflow and map the data that each step passes forward.",
    icon: "spark",
    view: "result-actions",
    actionLabel: "Open Workflows",
    body: <>
      <p>Open a project and choose <strong>Workflows</strong>. In the <strong>Workflow builder</strong>, each step receives a dataset, applies its own rules, and produces a new dataset. Choose <strong>Continue with this output</strong> to send the results into another step, or connect multiple steps to the same output to branch.</p>
      <p>Preview the workflow to inspect each step’s record counts and sample results. Save it as manual or schedule daily or weekly evaluation. Destination selections in the builder are previews only; the <strong>Saved result</strong> tab still supports live browser notifications through your saved device preference.</p>
      <p>Use <strong>API request</strong> when another system should start the workflow through Signal’s authenticated GraphQL service.</p>
      <ol>
        <li><strong>Triggered by API</strong><span>Declare the input field the caller will send, such as <code>query</code>.</span></li>
        <li><strong>Call a web service</strong><span>Choose a public HTTPS JSON endpoint and map the value into a request field, such as <code>check</code>.</span></li>
        <li><strong>Map the response</strong><span>Pick a response path, such as <code>json.check</code>, and give the output field a name, such as <code>mappedResult</code>.</span></li>
      </ol>
      <p>Expand <strong>GraphQL integration guide</strong> for your environment’s endpoint, OAuth authorization, example requests, and the operation receipt subscription. Use <strong>API runs</strong> to inspect the mapped result after execution.</p>
    </>,
  },
];

export const RESEARCH_WALKTHROUGH_STEP_COUNT = steps.length;

export function ResearchWalkthrough({ step, hasProject, onStep, onClose, onComplete, onOpenView, onStartGuidedSetup }: {
  step: number;
  hasProject: boolean;
  onStep: (step: number) => void;
  onClose: () => void;
  onComplete: () => void;
  onOpenView: (view: ResearchView) => void;
  onStartGuidedSetup: () => void;
}) {
  const index = Math.min(Math.max(step, 0), steps.length - 1);
  const current = steps[index]!;
  const last = index === steps.length - 1;
  const actionNeedsProject = current.view !== undefined && current.view !== "overview" && current.view !== "projects";

  return <div className="modal-layer walkthrough-layer">
    <section className="research-dialog modal-open walkthrough-dialog" role="dialog" aria-modal="true" aria-labelledby="research-walkthrough-title">
      <header className="walkthrough-head">
        <div className="walkthrough-title-row">
          <span className="walkthrough-icon"><Icon name={current.icon}/></span>
          <div><div className="section-kicker">{current.eyebrow}</div><h2 id="research-walkthrough-title">{current.title}</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close research guide"><Icon name="close"/></button>
        </div>
        <p>{current.summary}</p>
        <div className="walkthrough-progress" aria-label={`Research guide step ${index + 1} of ${steps.length}`}>
          <span style={{ width: `${((index + 1) / steps.length) * 100}%` }}/>
        </div>
        <small>Step {index + 1} of {steps.length}</small>
      </header>
      <div className="walkthrough-body" tabIndex={0} aria-label={`${current.title} guide content`}>{current.body}</div>
      <footer className="walkthrough-actions">
        <button className="button subtle" onClick={index === 0 ? onClose : () => onStep(index - 1)}>{index === 0 ? "Skip for now" : "Back"}</button>
        <div>
          {index === 0 || last ? <button className="button primary walkthrough-start" onClick={onStartGuidedSetup}><Icon name="spark"/>Start hands-on setup</button> : null}
          {current.view ? <button className="button subtle walkthrough-open" onClick={() => onOpenView(current.view!)}><Icon name="external"/>{actionNeedsProject && !hasProject ? "Create a project first" : current.actionLabel}</button> : null}
          {last ? <button className="button subtle" onClick={onComplete}><Icon name="check"/>Finish overview</button> : <button className="button primary" onClick={() => onStep(index + 1)}>Next<Icon name="arrow"/></button>}
        </div>
      </footer>
    </section>
  </div>;
}
