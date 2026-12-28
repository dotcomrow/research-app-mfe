import { useId } from "react";

const components = [
  ["website", "Signal website"],
  ["research-api", "Research API"],
  ["collection-worker", "Collection worker"],
  ["processing-worker", "Processing worker"],
  ["async-model-service", "Async model service"],
  ["ollama", "Ollama"],
  ["openwebui", "OpenWebUI"],
] as const;

const statusLabels = {
  operational: "Operational",
  degraded: "Degraded",
  outage: "Outage",
  maintenance: "Maintenance",
  unknown: "Unavailable",
};

type Status = keyof typeof statusLabels;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readChecks(snapshot: unknown) {
  const checks = new Map<string, { status: Status; checkedAt: number }>();
  if (!isRecord(snapshot) || snapshot.ok !== true || !Array.isArray(snapshot.checks)) return checks;
  for (const check of snapshot.checks) {
    if (!isRecord(check) || typeof check.key !== "string" || typeof check.status !== "string"
      || !Object.prototype.hasOwnProperty.call(statusLabels, check.status) || typeof check.checked_at !== "string") continue;
    const checkedAt = Date.parse(check.checked_at);
    if (!Number.isFinite(checkedAt) || checkedAt <= (checks.get(check.key)?.checkedAt ?? -Infinity)) continue;
    checks.set(check.key, { status: check.status as Status, checkedAt });
  }
  return checks;
}

export function SignalHealthPanel({ snapshot }: { snapshot: unknown }) {
  const heading = useId();
  const checks = readChecks(snapshot);
  const rows = components.map(([key, label]) => ({ key, label, check: checks.get(key) }));
  const latestCheck = Math.max(...rows.map(({ check }) => check?.checkedAt ?? -Infinity));
  const checkedAt = Number.isFinite(latestCheck) ? new Date(latestCheck) : undefined;

  return <section className="panel signal-health-panel" aria-labelledby={heading}>
    <div className="panel-head">
      <div>
        <h2 id={heading}>Signal health</h2>
        {checkedAt && <p>Last checked <time dateTime={checkedAt.toISOString()}>{checkedAt.toLocaleString(undefined, {
          month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
        })}</time></p>}
      </div>
    </div>
    <ul className="signal-health-list">
      {rows.map(({ key, label, check }) => {
        const status = check?.status ?? "unknown";
        return <li key={key}>
          <span>{label}</span>
          <span className="signal-health-state" data-status={status}>{statusLabels[status]}</span>
        </li>;
      })}
    </ul>
  </section>;
}
