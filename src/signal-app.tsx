"use client";

import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { ModalLayer } from "./modal-layer";
import type { ResearchNavigationStore } from "./research-navigation";
import { USER_PREFERENCES_OPEN_EVENT } from "./research-preferences";
import { SignalHealthPanel } from "./signal-health";

export type ResearchView = "overview" | "opportunities" | "signals" | "projects" | "sources" | "programs" | "investigations" | "reports" | "preferences" | "storage" | "settings" | "result-actions" | "feedback" | "status";
type View = ResearchView;
export type IconName = "overview" | "spark" | "pulse" | "folder" | "network" | "report" | "storage" | "trash" | "close" | "menu" | "search" | "plus" | "more" | "arrow" | "watch" | "check" | "feature" | "pain" | "strength" | "download" | "external";
export type ThemeMode = "auto" | "light" | "dark";

function normalizeThemeMode(value: string | null | undefined): ThemeMode | null {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "auto" || normalized === "light" || normalized === "dark" ? normalized : null;
}

function readShellThemeMode(fallback: ThemeMode): ThemeMode {
  const liveMode = normalizeThemeMode(document.documentElement.dataset.themeMode);
  if (liveMode) return liveMode;

  const configuredMode = normalizeThemeMode(document.getElementById("cms-root")?.dataset.themeModeDefault);
  return configuredMode ?? fallback;
}

function isDarkTheme(mode: ThemeMode, systemDark: boolean): boolean {
  return mode === "dark" || (mode === "auto" && systemDark);
}

export function useShellDarkMode(defaultTheme: ThemeMode): boolean {
  const [dark, setDark] = useState(() => isDarkTheme(
    readShellThemeMode(defaultTheme),
    window.matchMedia("(prefers-color-scheme: dark)").matches,
  ));

  useEffect(() => {
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
    const syncTheme = () => setDark(isDarkTheme(readShellThemeMode(defaultTheme), systemDark.matches));
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme-mode"],
    });
    systemDark.addEventListener("change", syncTheme);
    syncTheme();

    return () => {
      observer.disconnect();
      systemDark.removeEventListener("change", syncTheme);
    };
  }, [defaultTheme]);

  return dark;
}

type Opportunity = {
  id: number;
  title: string;
  thesis: string;
  category: string;
  score: number;
  change: number;
  evidence: number;
  sources: string[];
  tags: string[];
  points: string;
};

const opportunities: Opportunity[] = [
  { id: 1, title: "Calm team knowledge capture", thesis: "Turn fragmented meetings and chat decisions into a trusted, searchable team memory without another heavyweight wiki.", category: "Productivity", score: 92, change: 18, evidence: 684, sources: ["RD", "AS", "GP"], tags: ["High intent", "Weak incumbents"], points: "Repeated complaints about setup burden, stale pages, and poor mobile capture." },
  { id: 2, title: "Field service photo workflows", thesis: "Offline-first job documentation for small field teams that need fast photo proof, annotations, and client-ready reports.", category: "Vertical SaaS", score: 89, change: 12, evidence: 517, sources: ["GP", "YT", "GH"], tags: ["Rising", "Paid demand"], points: "Users improvise with camera rolls, chat threads, and PDF tools." },
  { id: 3, title: "Privacy-first family organizer", thesis: "A shared household planner that combines calendars, tasks, school updates, and documents without ad-tech tracking.", category: "Consumer", score: 86, change: 26, evidence: 1042, sources: ["AS", "RD", "YT"], tags: ["Large market", "Trust gap"], points: "Strong demand for simpler onboarding, privacy, and reliable cross-platform sync." },
  { id: 4, title: "Creator sponsorship operations", thesis: "Lightweight CRM and delivery workflow for small creators managing inbound sponsors across email, assets, and invoicing.", category: "Creator tools", score: 82, change: 9, evidence: 398, sources: ["PH", "RD", "YT"], tags: ["Workflow gap", "Monetizable"], points: "Existing CRMs are too broad; spreadsheets break when deliverables multiply." },
  { id: 5, title: "Local-first research notebook", thesis: "A focused evidence notebook with source traceability, clustering, and export for analysts who cannot place data in public AI tools.", category: "Research", score: 80, change: 15, evidence: 327, sources: ["HN", "GH", "RD"], tags: ["Technical users", "Privacy"], points: "Researchers want modern synthesis without losing custody or provenance." },
  { id: 6, title: "Medication experience tracker", thesis: "Private symptom and side-effect journaling that produces concise visit summaries without giving medical advice.", category: "Health utility", score: 77, change: 7, evidence: 892, sources: ["AS", "GP", "FM"], tags: ["High pain", "Regulated"], points: "Users struggle to recall timing and patterns during short appointments." },
  { id: 7, title: "Contractor change-order capture", thesis: "Make scope changes signable on-site with photos, price impact, and an audit trail before work proceeds.", category: "Construction", score: 75, change: 21, evidence: 286, sources: ["RD", "YT", "RV"], tags: ["Revenue leakage", "Mobile"], points: "Small contractors lose margin when verbal changes are not documented." },
  { id: 8, title: "Neighborhood inventory exchange", thesis: "A private, trust-based way for neighbors to lend tools and rarely-used equipment with clear availability and accountability.", category: "Community", score: 69, change: -3, evidence: 244, sources: ["RD", "AS", "GP"], tags: ["Network effects", "Trust"], points: "Demand exists, but moderation and local density remain constraints." },
];

const sourceCatalog = [
  { key: "AS", name: "Apple App Store", detail: "Ratings, reviews & ranking", records: "6,840", freshness: "8 min", color: "apple" },
  { key: "GP", name: "Google Play", detail: "Reviews & app metadata", records: "5,291", freshness: "12 min", color: "play" },
  { key: "RD", name: "Reddit", detail: "Posts, comments & communities", records: "3,944", freshness: "Live", color: "reddit" },
  { key: "HN", name: "Hacker News", detail: "Stories & discussions", records: "821", freshness: "21 min", color: "hn" },
  { key: "YT", name: "YouTube", detail: "Videos, comments & channels", records: "616", freshness: "34 min", color: "yt" },
  { key: "PH", name: "Product Hunt", detail: "Products & launch feedback", records: "402", freshness: "1 hr", color: "product" },
  { key: "GH", name: "GitHub", detail: "Issues & discussions", records: "378", freshness: "16 min", color: "git" },
  { key: "RV", name: "Review sites", detail: "Public software reviews", records: "128", freshness: "2 hr", color: "review" },
  { key: "FM", name: "Forums", detail: "Configured public communities", records: "—", freshness: "Setup", color: "forum" },
];

const projects = [
  { name: "Mobile productivity", description: "Consumer and prosumer apps with strong demand but persistent workflow complaints.", color: "#2563eb", queries: 12, sources: 14, signals: 68, updated: "4 min ago" },
  { name: "Small business operations", description: "Manual back-office and field workflows with measurable cost or revenue impact.", color: "#12a7b9", queries: 8, sources: 10, signals: 42, updated: "2 hr ago" },
  { name: "Private AI workflows", description: "Local-first and data-controlled research, knowledge, and automation products.", color: "#e8a33d", queries: 6, sources: 9, signals: 31, updated: "Yesterday" },
  { name: "Paid research workspace", description: "Reusable client intelligence workflow for scoped, evidence-backed reports.", color: "#8b6cf4", queries: 4, sources: 7, signals: 18, updated: "3 days ago" },
];

const reports = [
  { title: "Mobile productivity opportunity brief", type: "Opportunity brief", pages: 18, date: "Nov 2, 2026", status: "Ready" },
  { title: "Q4 competitor movement", type: "Market pulse", pages: 12, date: "Oct 29, 2026", status: "Ready" },
  { title: "Customer voice: field service", type: "Voice of customer", pages: 24, date: "Oct 24, 2026", status: "Ready" },
  { title: "Privacy-first consumer apps", type: "Trend report", pages: 16, date: "Oct 18, 2026", status: "Draft" },
];

const paths: Record<IconName, ReactNode> = {
  overview: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  spark: <path d="m12 3 1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3Zm7 11 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14ZM5 14l1.2 2.8L9 18l-2.8 1.2L5 22l-1.2-2.8L1 18l2.8-1.2L5 14Z"/>,
  pulse: <path d="M3 12h4l2-7 4 14 2-7h6"/>,
  folder: <path d="M3 6h7l2 2h9v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/>,
  network: <><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="12" cy="18" r="3"/><path d="m8.5 7.5 2.5 7M15.5 7.5 13 15M9 6h6"/></>,
  report: <><path d="M5 2h10l4 4v16H5z"/><path d="M14 2v5h5M8 12h8M8 16h8"/></>,
  storage: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7"/></>,
  trash: <><path d="M4 7h16M9 3h6l1 4H8l1-4ZM7 7l1 14h8l1-14M10 11v6M14 11v6"/></>,
  close: <path d="m5 5 14 14M19 5 5 19"/>, menu: <path d="M4 7h16M4 12h16M4 17h16"/>, search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  plus: <path d="M12 5v14M5 12h14"/>, more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  arrow: <path d="m9 18 6-6-6-6"/>, watch: <path d="M4 4h16v18l-8-5-8 5z"/>, check: <path d="m4 12 5 5L20 6"/>, feature: <path d="m12 3 2.3 5.4L20 10l-4.5 3.8L17 20l-5-3-5 3 1.5-6.2L4 10l5.7-1.6L12 3Z"/>, pain: <path d="M12 3 2 21h20L12 3Zm0 6v5m0 3v.1"/>, strength: <><path d="M8 12V7a2 2 0 0 1 4 0v4-6a2 2 0 0 1 4 0v7-4a2 2 0 0 1 4 0v6c0 5-3 8-8 8H9c-3 0-5-2-6-5l-1-3a2 2 0 0 1 3-2l3 2"/></>, download: <><path d="M12 3v12m-4-4 4 4 4-4"/><path d="M5 20h14"/></>, external: <><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 13v7H4V6h7"/></>,
};

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const sourceClass: Record<string, string> = { RD: "reddit", AS: "apple", GP: "play", HN: "hn", YT: "yt", GH: "git" };

function Sources({ values }: { values: string[] }) {
  return <div className="source-stack" aria-label={`Sources: ${values.join(", ")}`}>{values.map((value) => <span className={`source-dot ${sourceClass[value] || ""}`} key={value}>{value}</span>)}</div>;
}

function Trend({ index = 0 }: { index?: number }) {
  const lines = ["2,24 13,20 24,21 35,12 47,16 59,7 72,10 84,4 98,6", "2,23 13,21 24,15 35,18 47,11 59,14 72,7 84,9 98,3", "2,22 13,18 24,20 35,14 47,9 59,12 72,4 84,8 98,2"];
  return <svg className="sparkline" viewBox="0 0 100 28" preserveAspectRatio="none"><polyline points={lines[index % lines.length]} /></svg>;
}

function PageHead({ kicker, title, description, action }: { kicker: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-head"><div><div className="section-kicker">{kicker}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

type SignalAppProps = {
  initialView?: ResearchView;
  defaultTheme?: "auto" | "light" | "dark";
  userName?: string;
  workspaceName?: string;
  signalHealth?: unknown;
  onNotify?: (message: string) => void;
  onOverlayChange?: (active: boolean) => void;
  navigationStore?: ResearchNavigationStore;
};

export function SignalApp({
  initialView = "overview",
  defaultTheme = "auto",
  userName = "Chris Lyons",
  workspaceName = "Research workspace",
  signalHealth,
  onNotify,
  onOverlayChange,
  navigationStore,
}: SignalAppProps) {
  const [view, setView] = useState<View>(() => navigationStore?.readView() ?? initialView);
  const showingStatus = view === "status";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const dark = useShellDarkMode(defaultTheme);
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [detailTab, setDetailTab] = useState("insights");
  const [researchOpen, setResearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [watched, setWatched] = useState<number[]>([1, 3]);
  const [enabledSources, setEnabledSources] = useState<string[]>(sourceCatalog.slice(0, 8).map((source) => source.key));
  const [toasts, setToasts] = useState<string[]>([]);

  const modalOpen = selected !== null || researchOpen;

  useLayoutEffect(() => {
    onOverlayChange?.(sidebarOpen || modalOpen);
    return () => onOverlayChange?.(false);
  }, [modalOpen, onOverlayChange, sidebarOpen]);

  const visibleOpportunities = useMemo(() => opportunities.filter((opportunity) => {
    const matchesSearch = `${opportunity.title} ${opportunity.thesis} ${opportunity.category} ${opportunity.tags.join(" ")}`.toLowerCase().includes(search.toLowerCase());
    const matchesSource = sourceFilter === "all" || opportunity.sources.includes(sourceFilter);
    return matchesSearch && matchesSource;
  }), [search, sourceFilter]);

  const notify = (message: string) => {
    if (onNotify) {
      onNotify(message);
      return;
    }
    setToasts((items) => [...items, message]);
    window.setTimeout(() => setToasts((items) => items.slice(1)), 2600);
  };

  const changeView = (next: View) => {
    setView(next);
    setSidebarOpen(false);
    void navigationStore?.writeView(next).catch(() => undefined);
  };

  useEffect(() => {
    if (!navigationStore) return;
    if (!navigationStore.readView()) void navigationStore.writeView(view, { replace: true }).catch(() => undefined);
    return navigationStore.subscribe((nextView) => {
      if (!nextView) return;
      setView(nextView);
      setSidebarOpen(false);
    });
  }, [navigationStore]);

  useEffect(() => {
    const openPreferences = () => {
      setView("settings");
      setSidebarOpen(false);
      void navigationStore?.writeView("settings").catch(() => undefined);
    };
    window.addEventListener(USER_PREFERENCES_OPEN_EVENT, openPreferences);
    return () => window.removeEventListener(USER_PREFERENCES_OPEN_EVENT, openPreferences);
  }, [navigationStore]);

  const toggleWatch = (id: number) => {
    const isWatched = watched.includes(id);
    setWatched((items) => isWatched ? items.filter((item) => item !== id) : [...items, id]);
    notify(isWatched ? "Removed from watchlist" : "Added to watchlist");
  };

  const initials = userName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "SS";
  const closeActiveModal = () => {
    if (selected) setSelected(null);
    else if (researchOpen) setResearchOpen(false);
  };

  return <div className="signal-root" data-theme={dark ? "dark" : "light"}>
    <div className="ambient ambient-one" /><div className="ambient ambient-two" />
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true"><svg viewBox="0 0 42 42"><path d="M31 11c-5.5-3.1-13.8-2.5-17 1.2-3.8 4.4-.8 8.3 5 8.9l7.8 1c4.6.6 5.1 4.4 2.2 6.5-4.3 3-11.6 1.6-15.2-2.5"/></svg></div>
          <div><div className="brand-name">Suncoast Signal</div><div className="eyebrow">Opportunity intelligence</div></div>
          <button className="icon-button mobile-only" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><Icon name="close" /></button>
        </div>
        <nav className="nav-stack" aria-label="Primary navigation">
          {([
            ["overview", "Overview", "overview"], ["opportunities", "Opportunities", "spark"], ["signals", "Signal monitor", "pulse"], ["projects", "Research projects", "folder"], ["sources", "Sources", "network"], ["programs", "Continuous scanning", "pulse"], ["investigations", "Investigations", "search"], ["reports", "Reports", "report"],
          ] as [View, string, IconName][]).map(([key, label, icon]) => <button className={`nav-item ${view === key ? "active" : ""}`} onClick={() => changeView(key)} key={key}><Icon name={icon}/><span>{label}</span>{key === "opportunities" ? <b>24</b> : key === "signals" ? <i>7</i> : null}</button>)}
          <button type="button" className={`nav-item ${showingStatus ? "active" : ""}`} aria-current={showingStatus ? "page" : undefined} onClick={() => changeView("status")}><Icon name="pulse"/><span>Signal status</span></button>
        </nav>
        {!showingStatus && <>
        <div className="sidebar-actions" aria-label="Research actions">
          <button className="button primary sidebar-new-research" onClick={() => setResearchOpen(true)}><Icon name="plus"/>New research</button>
          <button className="button sidebar-search" onClick={() => changeView("opportunities")} aria-label="Search opportunities" title="Search opportunities"><Icon name="search"/></button>
        </div>
        <div className="sidebar-label">Active project</div>
        <button className="project-switcher" onClick={() => changeView("projects")}><span className="project-glyph">MP</span><span><strong>Mobile productivity</strong><small>12 queries · 14 sources</small></span><Icon name="arrow" /></button>
        <div className="ingest-card"><div className="ingest-head"><span>Ingestion status</span><span className="status live"><u/> Live</span></div><div className="ingest-value"><strong>18,420</strong><span>records today</span></div><div className="progress"><span style={{ width: "76%" }}/></div><div className="ingest-meta"><span>9 of 12 complete</span><span>Next: 14 min</span></div></div>
        <div className="sidebar-footer"><div className="avatar">{initials}</div><span><strong>{userName}</strong><small>{workspaceName}</small></span><button className="icon-button" aria-label="More account options"><Icon name="more"/></button></div>
        </>}
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-only" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Icon name="menu"/></button>
          <div className="breadcrumbs"><span>{showingStatus ? "Signal" : "Research"}</span><i>/</i><strong>{viewLabels[view]}</strong></div>
        </header>
        <section className="page-content">
          {showingStatus && <SignalHealthPanel snapshot={signalHealth}/>}
          {view === "overview" && <Overview userName={userName} onOpen={(item) => { setSelected(item); setDetailTab("insights"); }} onViewAll={() => changeView("opportunities")} />}
          {view === "opportunities" && <OpportunitiesView items={visibleOpportunities} search={search} setSearch={setSearch} sourceFilter={sourceFilter} setSourceFilter={setSourceFilter} watched={watched} onOpen={(item) => { setSelected(item); setDetailTab("insights"); }} />}
          {view === "signals" && <SignalsView onOpen={(item) => setSelected(item)} />}
          {view === "projects" && <ProjectsView onNew={() => setResearchOpen(true)} />}
          {view === "sources" && <SourcesView enabled={enabledSources} onToggle={(key) => { setEnabledSources((items) => items.includes(key) ? items.filter((item) => item !== key) : [...items, key]); notify("Source configuration saved"); }} />}
          {view === "programs" && <ProjectsView onNew={() => setResearchOpen(true)} />}
          {view === "investigations" && <ProjectsView onNew={() => setResearchOpen(true)} />}
          {view === "reports" && <ReportsView onDownload={(title) => notify(`${title} prepared for download`)} />}
          {view === "settings" && <PreferencesPreview/>}
        </section>
      </main>
    </div>
    <ModalLayer active={modalOpen} onClose={closeActiveModal}>
      {selected && <OpportunityDetail item={selected} activeTab={detailTab} setActiveTab={setDetailTab} watched={watched.includes(selected.id)} onWatch={() => toggleWatch(selected.id)} onClose={() => setSelected(null)} onNotify={notify}/>}
      {researchOpen && <ResearchModal onClose={() => setResearchOpen(false)} onCreate={(name) => { setResearchOpen(false); notify(`${name} created and initial ingestion started`); changeView("projects"); }}/>}
    </ModalLayer>
    <div className="toast-region" aria-live="polite">{toasts.map((toast, index) => <div className="toast" key={`${toast}-${index}`}><Icon name="check"/><span>{toast}</span></div>)}</div>
  </div>;
}

const viewLabels: Record<View, string> = { overview: "Overview", opportunities: "Opportunities", signals: "Signal monitor", projects: "Research projects", sources: "Sources", programs: "Continuous scanning", investigations: "Investigations", reports: "Reports", preferences: "Rules & tuning", storage: "Storage", settings: "Preferences", "result-actions": "Result actions", feedback: "Send feedback", status: "Status" };

function PreferencesPreview() {
  return <><PageHead kicker="Personal settings" title="Make Signal comfortable to use." description="Preference persistence is available when the application is connected to the Suncoast shell."/><section className="panel preferences-preview"><div className="panel-head"><div><h2>Application preferences</h2><p>Connect the live Research application to save guided-setup and font-size choices.</p></div></div></section></>;
}

function Overview({ userName, onOpen, onViewAll }: { userName: string; onOpen: (item: Opportunity) => void; onViewAll: () => void }) {
  const firstName = userName.split(/\s+/).filter(Boolean)[0] || "researcher";
  return <>
    <PageHead kicker="Mobile productivity · Live project" title={`Good morning, ${firstName}.`} description="The market moved while you were away. Three high-confidence opportunities gained meaningful evidence in the last 24 hours." action={<div className="date-control"><button>7d</button><button className="active">30d</button><button>90d</button><button>1y</button></div>} />
    <div className="metrics-grid">
      <Metric icon="spark" tone="" label="Ranked opportunities" value="24" note={<><span className="delta">↑ 4</span> this week</>} />
      <Metric icon="pulse" tone="cyan" label="Signals captured" value="1,284" note={<><span className="delta">↑ 18%</span> vs prior period</>} />
      <Metric icon="network" tone="amber" label="Evidence items" value="18.4k" note={<>Across 9 active sources</>} />
      <Metric icon="watch" tone="green" label="Watched products" value="16" note={<>2 alerts need review</>} />
    </div>
    <div className="dashboard-grid">
      <section className="panel"><div className="panel-head"><div><h2>Top opportunities</h2><p>Ranked by evidence, momentum, market gap, and monetization potential.</p></div><button className="text-link" onClick={onViewAll}>View all →</button></div><div className="opportunity-list">{opportunities.slice(0,5).map((item, index) => <OpportunityRow key={item.id} item={item} index={index} onOpen={() => onOpen(item)}/>)}</div></section>
      <div className="side-stack"><SignalChart/><SignalBrief onOpen={() => onOpen(opportunities[2])}/></div>
    </div>
  </>;
}

function Metric({ icon, tone, label, value, note }: { icon: IconName; tone: string; label: string; value: string; note: ReactNode }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}><Icon name={icon}/></span></div><div className="metric-value">{value}</div><div className="metric-foot">{note}</div></div>;
}

function OpportunityRow({ item, index, onOpen }: { item: Opportunity; index: number; onOpen: () => void }) {
  return <div className="opportunity-row" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(event) => event.key === "Enter" && onOpen()}><div className={`rank-badge ${index < 2 ? "hot" : ""}`}>{item.score}</div><div className="opportunity-main"><div className="opportunity-title"><strong>{item.title}</strong><span className="tag blue">{item.category}</span></div><p>{item.points}</p><div className="tags">{item.tags.map((tag, tagIndex) => <span className={`tag ${tagIndex ? "cyan" : ""}`} key={tag}>{tag}</span>)}</div></div><div className="trend-block"><Trend index={index}/><div className="trend-label"><span className="delta">+{item.change}%</span> momentum</div></div><Sources values={item.sources}/><Icon name="arrow" className="row-arrow"/></div>;
}

function SignalChart() {
  return <section className="panel"><div className="panel-head"><div><h2>Signal momentum</h2><p>Normalized interest by theme.</p></div><button className="icon-button"><Icon name="more"/></button></div><div className="signal-chart"><div className="chart-legend"><span><i/>Knowledge capture</span><span><i/>Field workflows</span><span><i/>Private AI</span></div><svg className="line-chart" viewBox="0 0 330 145" preserveAspectRatio="none"><path className="grid" d="M25 20H325M25 55H325M25 90H325M25 125H325"/><path className="series primary-line" d="M25 115C62 110 72 95 105 97S150 68 180 72s43-30 72-22 43-26 73-31"/><path className="series cyan-line" d="M25 121c31-8 54 3 80-11s45 1 75-19 47 5 73-15 41-8 72-24"/><path className="series amber-line" d="M25 128c30-4 53-8 80-6s48-17 75-11 45-20 73-15 43-14 72-17"/><text x="25" y="142">OCT 06</text><text x="164" y="142">OCT 20</text><text x="292" y="142">NOV 03</text></svg></div></section>;
}

function SignalBrief({ onOpen }: { onOpen: () => void }) {
  return <section className="panel"><div className="panel-head"><div><h2>Signals worth attention</h2><p>Unusual movement across monitored topics.</p></div></div><div className="signal-list"><SignalItem icon="pulse" title="Privacy-first family tools" meta="Reddit + App Store · 3h ago" score="+26%"/><SignalItem icon="feature" title="Photo-to-report workflows" meta="YouTube + Play · 7h ago" score="+21%"/><SignalItem icon="pain" title="Notion mobile frustration" meta="4 sources · 11h ago" score="+18%"/></div><button className="text-link" style={{ margin: "0 12px 13px" }} onClick={onOpen}>Open strongest signal →</button></section>;
}

function SignalItem({ icon, title, meta, score }: { icon: IconName; title: string; meta: string; score: string }) { return <div className="signal-item"><span className="signal-glyph"><Icon name={icon}/></span><span><strong>{title}</strong><span>{meta}</span></span><span className="signal-score">{score}</span></div>; }

function OpportunitiesView({ items, search, setSearch, sourceFilter, setSourceFilter, watched, onOpen }: { items: Opportunity[]; search: string; setSearch: (value: string) => void; sourceFilter: string; setSourceFilter: (value: string) => void; watched: number[]; onOpen: (item: Opportunity) => void }) {
  return <><PageHead kicker="Opportunity feed" title="Where the market is leaving value behind." description="Explore ranked product and business opportunities backed by source-level evidence, user language, and momentum signals." action={<button className="button subtle"><Icon name="watch"/>Watchlist · {watched.length}</button>}/><section className="panel"><div className="filterbar"><div className="search-field"><Icon name="search"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search opportunities, pain points, or categories…" aria-label="Search opportunities"/></div><select className="select" value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)} aria-label="Filter by source"><option value="all">All sources</option>{sourceCatalog.map((source) => <option value={source.key} key={source.key}>{source.name}</option>)}</select><select className="select" aria-label="Sort opportunities"><option>Highest score</option><option>Fastest growth</option><option>Most evidence</option></select></div><div className="opportunity-grid">{items.length ? items.map((item, index) => <div className="opportunity-card" key={item.id} onClick={() => onOpen(item)} role="button" tabIndex={0} onKeyDown={(event) => event.key === "Enter" && onOpen(item)}><div className="card-top"><Sources values={item.sources}/><div className="score-ring" style={{ "--score": item.score } as React.CSSProperties}><span>{item.score}</span></div></div><h3>{item.title}</h3><p>{item.thesis}</p><div className="tags"><span className="tag blue">{item.category}</span>{item.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div><div className="card-meta"><span>{item.evidence.toLocaleString()} evidence items</span><span className={item.change >= 0 ? "delta" : "delta down"}>{item.change >= 0 ? "+" : ""}{item.change}%</span></div></div>) : <div className="empty-state"><strong>No matching opportunities</strong>Try a broader search or another source.</div>}</div></section></>;
}

function SignalsView({ onOpen }: { onOpen: (item: Opportunity) => void }) {
  return <><PageHead kicker="Trend intelligence" title="See weak signals before they become obvious." description="Momentum is normalized across review volume, discussion velocity, sentiment shifts, search language, and product activity." action={<div className="date-control"><button>24h</button><button className="active">7d</button><button>30d</button></div>}/><div className="dashboard-grid"><SignalChart/><section className="panel"><div className="panel-head"><div><h2>Detection model</h2><p>Prototype scoring inputs.</p></div></div><div className="signal-list"><SignalItem icon="pulse" title="Discussion velocity" meta="Cross-source volume acceleration" score="31%"/><SignalItem icon="pain" title="Pain intensity" meta="Repeated high-friction language" score="27%"/><SignalItem icon="feature" title="Feature convergence" meta="Same unmet need across cohorts" score="24%"/><SignalItem icon="network" title="Market activity" meta="Launches, issues, and competitor movement" score="18%"/></div></section></div><section className="panel" style={{ marginTop: 16 }}><div className="panel-head"><div><h2>Emerging signal stream</h2><p>Evidence clusters with statistically unusual movement.</p></div></div><div className="opportunity-list">{opportunities.slice(2,7).map((item, index) => <OpportunityRow key={item.id} item={item} index={index} onOpen={() => onOpen(item)}/>)}</div></section></>;
}

function ProjectsView({ onNew }: { onNew: () => void }) {
  return <><PageHead kicker="Saved research" title="Projects keep every question, source, and decision together." description="Use projects for product discovery today, then reuse the same model for market intelligence, customer voice, competitor research, or paid client work." action={<button className="button primary" onClick={onNew}><Icon name="plus"/>New project</button>}/><div className="project-grid">{projects.map((project) => <div className="project-card" key={project.name}><div className="source-card-head"><span className="project-color" style={{ background: project.color }}/><button className="icon-button"><Icon name="more"/></button></div><h3>{project.name}</h3><p>{project.description}</p><div className="project-meta"><div className="mini-stat"><strong>{project.queries}</strong><span>QUERIES</span></div><div className="mini-stat"><strong>{project.sources}</strong><span>SOURCES</span></div><div className="mini-stat"><strong>{project.signals}</strong><span>SIGNALS</span></div></div><div className="card-meta"><span>Updated {project.updated}</span><button className="text-link">Open →</button></div></div>)}</div></>;
}

function SourcesView({ enabled, onToggle }: { enabled: string[]; onToggle: (key: string) => void }) {
  return <><PageHead kicker="Source configuration" title="Bring the public market into one evidence layer." description="Configure acquisition policies, query scope, rate limits, and freshness per source. Connectors shown here are conceptual in this prototype." action={<button className="button subtle"><Icon name="plus"/>Add public source</button>}/><div className="source-grid">{sourceCatalog.map((source) => { const isEnabled = enabled.includes(source.key); return <div className="source-card" key={source.key}><div className="source-card-head"><div className="source-identity"><span className={`source-logo ${source.color}`}>{source.key}</span><span><strong>{source.name}</strong><small>{source.detail}</small></span></div><button className={`toggle ${isEnabled ? "on" : ""}`} aria-label={`${isEnabled ? "Disable" : "Enable"} ${source.name}`} onClick={() => onToggle(source.key)}/></div><div className="source-stats"><span>Records<strong>{isEnabled ? source.records : "Paused"}</strong></span><span>Freshness<strong>{isEnabled ? source.freshness : "—"}</strong></span></div><div className="source-health"><span className={`status ${isEnabled ? "live" : ""}`}><u/>{isEnabled ? "Healthy" : "Disabled"}</span><button className="text-link">Configure</button></div></div>; })}</div></>;
}

function ReportsView({ onDownload }: { onDownload: (title: string) => void }) {
  return <><PageHead kicker="Research output" title="Turn evidence into decisions people can use." description="Generate reusable briefs, competitor scans, trend reports, and client-ready research with source traceability built in." action={<button className="button primary"><Icon name="plus"/>Generate report</button>}/><div className="report-grid">{reports.map((report) => <div className="report-card" key={report.title}><div className="report-thumb"><Icon name="report"/></div><div className="card-meta"><span>{report.type}</span><span className={`tag ${report.status === "Draft" ? "amber" : "cyan"}`}>{report.status}</span></div><h3>{report.title}</h3><p>{report.pages} pages · Generated {report.date}</p><div className="form-actions"><button className="button subtle" onClick={() => onDownload(report.title)}><Icon name="download"/>Export</button><button className="button"><Icon name="external"/>Open</button></div></div>)}</div></>;
}

function OpportunityDetail({ item, activeTab, setActiveTab, watched, onWatch, onClose, onNotify }: { item: Opportunity; activeTab: string; setActiveTab: (value: string) => void; watched: boolean; onWatch: () => void; onClose: () => void; onNotify: (message: string) => void }) {
  const tabs = ["insights", "evidence", "competitors", "trend"];
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="detail-dialog modal-open" role="dialog" aria-modal="true" aria-label={item.title}><div className="detail-head"><div className="detail-topline"><div className="detail-title"><div className="score-ring" style={{ "--score": item.score } as React.CSSProperties}><span>{item.score}</span></div><div><h2>{item.title}</h2><p>{item.category} · {item.evidence.toLocaleString()} evidence items · Updated 6 min ago</p></div></div><div className="detail-actions"><button className={`button watch-button ${watched ? "primary" : "subtle"}`} onClick={onWatch}><Icon name={watched ? "check" : "watch"}/>{watched ? "Watching" : "Watch"}</button><button className="button" onClick={() => onNotify("Opportunity brief queued for generation")}><Icon name="report"/>Create brief</button><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div></div><div className="detail-summary"><div className="summary-box"><span>OPPORTUNITY THESIS</span><p>{item.thesis}</p></div><div className="summary-box"><span>MOMENTUM</span><strong className="delta">+{item.change}%</strong></div><div className="summary-box"><span>EVIDENCE</span><strong>{item.evidence}</strong></div><div className="summary-box"><span>SOURCES</span><strong>{item.sources.length}</strong></div></div></div><div className="detail-tabs">{tabs.map((tab) => <button className={`detail-tab ${activeTab === tab ? "active" : ""}`} onClick={() => setActiveTab(tab)} key={tab}>{tab[0].toUpperCase() + tab.slice(1)}</button>)}</div><div className="detail-body">{activeTab === "insights" && <Insights/>}{activeTab === "evidence" && <Evidence/>}{activeTab === "competitors" && <Competitors/>}{activeTab === "trend" && <DetailTrend/>}</div></section></div>;
}

function Insights() { return <div className="detail-grid"><div><div className="section-kicker" style={{ marginBottom: 10 }}>Feedback clusters</div><div className="insight-list"><Insight icon="pain" tone="negative" title="Information goes stale too quickly" text="Teams stop trusting knowledge bases when maintenance becomes a separate job." meta="204 mentions · 3 sources" count="31%"/><Insight icon="feature" tone="" title="Capture decisions where work happens" text="Users want passive capture from meetings and chat with a clear review step." meta="168 mentions · 4 sources" count="26%"/><Insight icon="strength" tone="positive" title="Searchable context is highly valued" text="When existing tools work, universal search and linked context are the strongest retained benefits." meta="119 mentions · 3 sources" count="18%"/><Insight icon="pain" tone="negative" title="Mobile capture has too much friction" text="People defer saving information because mobile entry takes too many steps." meta="87 mentions · 2 sources" count="13%"/></div></div><div><div className="section-kicker" style={{ marginBottom: 10 }}>Market interpretation</div><div className="evidence-quote"><p>Position around low-maintenance capture and trust, not “another knowledge base.”</p><span>Recommended wedge</span></div><div className="evidence-quote"><p>Start with small product and consulting teams; their decisions are frequent and expensive to lose.</p><span>Initial segment</span></div><div className="evidence-quote"><p>Human review, source links, and deletion controls can become meaningful trust differentiators.</p><span>Defensibility</span></div></div></div>; }
function Insight({ icon, tone, title, text, meta, count }: { icon: IconName; tone: string; title: string; text: string; meta: string; count: string }) { return <div className="insight"><span className={`insight-icon ${tone}`}><Icon name={icon}/></span><span><strong>{title}</strong><p>{text}</p><small>{meta}</small></span><span className="insight-count">{count}</span></div>; }
function Evidence() { return <div className="detail-grid"><div><div className="section-kicker" style={{ marginBottom: 10 }}>Representative evidence</div>{["We don’t need more pages. We need the decisions from Slack to stop disappearing after two weeks.", "The mobile app is fine for reading, but capturing anything useful takes too long.", "Our wiki is comprehensive and nobody trusts it because half of it is from last year.", "I would pay for something that summarized decisions but always linked back to the original context."].map((quote, index) => <div className="evidence-quote" key={quote}><p>“{quote}”</p><span>{["Reddit · r/productmanagement", "Apple App Store review", "Hacker News discussion", "GitHub discussion"][index]} · {index + 2} days ago</span></div>)}</div><div><div className="section-kicker" style={{ marginBottom: 10 }}>Evidence mix</div><div className="source-stats"><span>Reddit<strong>214</strong></span><span>App reviews<strong>186</strong></span><span>GitHub<strong>104</strong></span><span>Other public<strong>180</strong></span></div><div className="evidence-quote" style={{ marginTop: 14 }}><p>Every cluster preserves source URL, capture time, query, excerpt, sentiment, and confidence.</p><span>Provenance model</span></div></div></div>; }
function Competitors() { return <div><div className="section-kicker" style={{ marginBottom: 10 }}>Comparative fit</div><div className="competitor-row"><strong>Product</strong><span>User love</span><span>Gap score</span></div>{[["Notion",76,68],["Confluence",61,82],["Slite",79,55],["Mem",73,63],["Proposed wedge",88,91]].map(([name, love, gap]) => <div className="competitor-row" key={String(name)}><strong>{name}</strong><div><div className="score-bar"><span style={{ width: `${love}%` }}/></div><small>{love}/100</small></div><div><div className="score-bar"><span style={{ width: `${gap}%`, background: "var(--cyan)" }}/></div><small>{gap}/100</small></div></div>)}</div>; }
function DetailTrend() { return <div><div className="section-kicker" style={{ marginBottom: 10 }}>12-month signal history</div><svg className="line-chart" viewBox="0 0 700 180" preserveAspectRatio="none"><path className="grid" d="M30 25H680M30 70H680M30 115H680M30 160H680"/><path className="series primary-line" strokeWidth="4" d="M30 150C90 145 112 133 160 137s72-27 120-22 75-41 124-31 78-48 126-37 78-34 150-41"/><path className="series cyan-line" strokeWidth="3" d="M30 157c50-8 95-1 130-13s81 4 120-18 75 2 124-24 90 11 126-21 85-16 150-29"/></svg><div className="chart-legend"><span><i/>Problem intensity</span><span><i/>Solution-seeking intent</span></div><div className="evidence-quote"><p>Momentum accelerated after several major knowledge tools introduced AI features without improving capture or content trust.</p><span>Model interpretation · confidence 0.82</span></div></div>; }

function ResearchModal({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string) => void }) {
  const [name, setName] = useState(""); const [selectedSources, setSelectedSources] = useState(["AS", "GP", "RD", "HN"]);
  const submit = (event: FormEvent) => { event.preventDefault(); if (name.trim()) onCreate(name.trim()); };
  return <div className="modal-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="research-dialog modal-open" role="dialog" aria-modal="true" aria-label="New research project"><div className="modal-head"><div><h2>Start a research project</h2><p>Define a market question and choose the first public signals to ingest.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div><form className="form-body" onSubmit={submit}><div className="form-row"><label htmlFor="project-name">PROJECT NAME</label><input id="project-name" className="form-control" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Construction field workflows" autoFocus required/></div><div className="form-row"><label htmlFor="research-question">PRIMARY RESEARCH QUESTION</label><textarea id="research-question" className="form-control" placeholder="Where are users showing repeated pain, active workarounds, and willingness to pay?"/></div><div className="form-row"><label>INITIAL SOURCES</label><div className="source-chips">{sourceCatalog.slice(0,7).map((source) => <button type="button" className={`source-chip ${selectedSources.includes(source.key) ? "selected" : ""}`} onClick={() => setSelectedSources((items) => items.includes(source.key) ? items.filter((item) => item !== source.key) : [...items, source.key])} key={source.key}>{source.name}</button>)}</div></div><div className="form-actions"><button type="button" className="button subtle" onClick={onClose}>Cancel</button><button type="submit" className="button primary"><Icon name="plus"/>Create & ingest</button></div></form></section></div>;
}
