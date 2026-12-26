import type { ReactNode } from "react";

export type WorkflowNode = {
  id: string;
  input: string;
  name: string;
  kind: "ai" | "filter" | "aggregate" | "transform";
  detail: string;
  state: "draft" | "waiting" | "running" | "complete" | "warning" | "failed";
  count?: number;
  unit?: "records" | "groups";
  outputs: string[];
};

export type WorkflowTree = { node: WorkflowNode; children: WorkflowTree[] };

export function workflowTree(nodes: WorkflowNode[], root = "project"): WorkflowTree[] {
  const build = (parent: string, seen: Set<string>): WorkflowTree[] =>
    nodes.filter(node => node.input === parent && !seen.has(node.id)).map(node => ({
      node,
      children: build(node.id, new Set([...seen, node.id])),
    }));
  return build(root, new Set([root]));
}

const kinds: Record<WorkflowNode["kind"], string> = {
  ai: "AI processing", filter: "Rules", aggregate: "Aggregate", transform: "Pass through",
};
const states: Record<WorkflowNode["state"], string> = {
  draft: "Not run", waiting: "Waiting", running: "Running", complete: "Complete", warning: "Has failures", failed: "Failed",
};

export function DatasetWorkflowGraph({
  nodes, selected, onSelect, onAdd, allowAdd, inputCount, status,
}: {
  nodes: WorkflowNode[];
  selected: string;
  onSelect: (id: string) => void;
  onAdd: (id: string) => void;
  allowAdd: boolean;
  inputCount?: number;
  status?: ReactNode;
}) {
  const branch = ({ node, children }: WorkflowTree): ReactNode => <li key={node.id}>
    <button type="button" className="dataset-graph-node" data-kind={node.kind} data-state={node.state}
      aria-pressed={selected === node.id} aria-controls="dataset-stage-inspector" onClick={() => onSelect(node.id)}>
      <span className="dataset-graph-node-type">{kinds[node.kind]}<span className="dataset-node-state">{states[node.state]}</span></span>
      <strong>{node.name || "Untitled step"}</strong>
      <span className="dataset-graph-node-detail">{node.detail}</span>
      {node.count !== undefined && <span className="dataset-node-count">{node.count.toLocaleString()} {node.unit ?? "records"}</span>}
      {node.outputs.length > 0 && <span className="dataset-node-actions">{node.outputs.join(" · ")} (preview)</span>}
    </button>
    {children.length > 0 && <ul>{children.map(branch)}</ul>}
  </li>;

  return <section className="dataset-graph-panel" aria-label="Workflow diagram">
    <div className="dataset-graph-header">
      <div><h3>Workflow map</h3><p>{nodes.length} processing {nodes.length === 1 ? "step" : "steps"} · Select a node to inspect it</p></div>
      <button type="button" className="button subtle" disabled={!allowAdd} onClick={() => onAdd(selected)}>+ Add step</button>
    </div>
    {status}
    <div className="dataset-graph-scroll" tabIndex={0} role="region" aria-label="Scrollable workflow map">
      <ul className="dataset-graph-tree">
        <li>
          <button type="button" className="dataset-graph-node dataset-graph-source" data-kind="source"
            aria-pressed={selected === "project"} aria-controls="dataset-stage-inspector" onClick={() => onSelect("project")}>
            <span className="dataset-graph-node-type">Input dataset</span>
            <strong>Project records</strong>
            <span className="dataset-graph-node-detail">{inputCount === undefined ? "Collected project evidence" : `${inputCount.toLocaleString()} records`}</span>
          </button>
          <ul>{workflowTree(nodes).map(branch)}</ul>
        </li>
      </ul>
    </div>
    <div className="dataset-graph-footer"><span>Lines show where each dataset flows. Multiple connections create branches.</span>
      <button type="button" className="button subtle" disabled={!allowAdd} onClick={() => onAdd("project")}>+ Branch from input</button></div>
  </section>;
}
