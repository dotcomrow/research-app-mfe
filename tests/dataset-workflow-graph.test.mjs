import test from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { createRequire } from "node:module";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const dir=mkdtempSync(join(tmpdir(),"signal-workflow-graph-"));
const compiled=join(dir,"graph.cjs");
writeFileSync(compiled,buildSync({entryPoints:["src/dataset-workflow-graph.tsx"],bundle:true,write:false,platform:"node",format:"cjs",jsx:"automatic"}).outputFiles[0].contents);
const {workflowTree,DatasetWorkflowGraph}=createRequire(import.meta.url)(compiled);
rmSync(dir,{recursive:true,force:true});

const node=(id,input,kind="filter",state="draft")=>({id,input,name:id,kind,state,detail:"Configured",outputs:[]});
const nodes=[
  node("classify","project","ai","complete"),
  node("payment","classify","ai","running"),
  node("paid","payment"),
  node("complaints","classify"),
  node("groups","complaints","aggregate"),
  {...node("recurring","groups"), count:3,unit:"groups",outputs:["Email"]},
];
test("workflow graph represents actual branching and preserves separate output paths",()=>{
  const graph=workflowTree(nodes);
  assert.deepEqual(graph.map(t=>t.node.id),["classify"]);
  assert.deepEqual(graph[0].children.map(t=>t.node.id),["payment","complaints"]);
  assert.equal(graph[0].children[0].children[0].node.id,"paid");
  assert.equal(graph[0].children[1].children[0].children[0].node.id,"recurring");
  const moved=nodes.map(n=>n.id==="groups"?{...n,input:"paid"}:n);
  assert.equal(workflowTree(moved)[0].children[0].children[0].children[0].node.id,"groups");
});
test("graph is selectable using buttons; active and result states remain visible",()=>{
  const html=renderToStaticMarkup(createElement(DatasetWorkflowGraph,{nodes,selected:"payment",onSelect(){},onAdd(){},allowAdd:false,inputCount:299}));
  assert.match(html,/aria-label="Workflow diagram"/);
  assert.match(html,/data-kind="ai" data-state="running" aria-pressed="true"/);
  assert.match(html,/299 records/);
  assert.match(html,/3 groups/);
  assert.match(html,/Email \(preview\)/);
  assert.match(html,/disabled="">\+ Add step/);
  assert.equal((html.match(/aria-pressed="true"/g)||[]).length,1);
});
