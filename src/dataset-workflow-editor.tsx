import { useEffect, useRef, useState } from "react";
import type { JsonObject } from "@dotcomrow/shell-contract";
import type { ResultActionApi } from "./result-actions-client";
import { DatasetWorkflowGraph } from "./dataset-workflow-graph";
import type { WorkflowNode } from "./dataset-workflow-graph";

type Operator="exists"|"equals"|"contains"|"atLeast"|"atMost";
type Rule={field:string;operator:Operator;value?:string|number|boolean|null};
type Output="notification"|"email"|"api";
type AIField={name:string;type:"text"|"number"|"boolean"|"enum";values?:string[]};
type AI={model:"qwen3:14b"|"llama3.1:8b"|"deepseek-r1:14b";instruction:string;inputFields:string[];batchSize:number;requireEvidence?:boolean;evidenceMode?:"quote"|"span";profile?:"general"|"review-classification"|"review-payment";repairBatchSize?:number;repairLimit?:number;fields:AIField[]};
const reviewAI:AI={model:"qwen3:14b",profile:"review-classification",evidenceMode:"span",instruction:"Classify the reviewer’s own experience and strongest complaint using the review classification rubric. Select evidence from the actual review, not its metadata. Treat feature requests as complaints when they describe a gap.",inputFields:["text","title"],batchSize:8,repairBatchSize:4,repairLimit:2000,requireEvidence:true,fields:[
 {name:"stance",type:"enum",values:["problem","mixed","benefit","neutral"]},
 {name:"issue",type:"enum",values:["schedule","auth","alerts","performance","navigation","sync","timekeeping","payroll","billing","privacy","support","availability","other","none"]}
]};
const paymentAI:AI={model:"qwen3:14b",profile:"review-payment",evidenceMode:"span",batchSize:8,repairBatchSize:4,repairLimit:2000,requireEvidence:true,inputFields:["text","title"],
 instruction:"Verify completed firsthand payment for this software or subscription. Do not confuse payroll or wages with payment for the app. Use the payment rubric and select a supporting span for positive or ambiguous personal payment claims.",
 fields:[{name:"payment",type:"enum",values:["explicitly_paid","not_established","unclear"]}]};
type AIMetrics={initialCalls:number;repairCalls:number;repairRows:number;modelElapsedMs:number};
const duration=(ms:number)=>ms<60000?Math.round(ms/1000)+"s":Math.floor(ms/60000)+"m "+Math.round(ms%60000/1000)+"s";
type Stage={id:string;name:string;input:string;rules:{match:"all"|"any";conditions:Rule[]};groupBy:{field:string;as:string}[];outputs:Output[];ai?:AI};
type Definition={version:1;stages:Stage[];maxAiCalls?:number;maxRunMinutes?:number};
type Schedule="manual"|"daily"|"weekly";
type Saved={id:string;name:string;revision:number;definition:Definition;schedule:Schedule;next_run_at?:string;last_run_at?:string;last_run?:Preview;last_error?:string;run_status?:"idle"|"queued"|"running"|"succeeded"|"failed";run_progress?:{stageName:string|null;stageIndex:number;stageCount:number;processed:number;total:number;calls:number;inputCount:number;aiSucceeded?:number;aiFailed?:number;aiUnlabeled?:number;repairPending?:number;attempt?:number;lastBatchElapsedMs?:number;aiMetrics?:AIMetrics;lastBatchError?:{code:string;offset:number;attempt:number;elapsedMs:number}}};
function aiFailureLabel(code:string):string{
  if(/^dataset_ai_http_[1-5][0-9]{2}$/.test(code))return `Local provider returned HTTP ${code.slice(-3)}`;
  const labels:Record<string,string>={dataset_ai_timeout:"Local model timed out",dataset_ai_transport:"Local model connection failed",dataset_ai_schema:"Response did not match the requested output schema",dataset_ai_invalid_json:"Invalid model JSON",dataset_ai_invalid_provider_json:"Invalid provider response",dataset_ai_requires_internal_ollama:"Internal Ollama endpoint required",incomplete_response:"Model response reached its output limit",record_id_mismatch:"Response omitted or changed record IDs",missing_input:"Required input text is missing",missing_evidence:"No evidence quote for a non-null label",ungrounded_quote:"Evidence quote was not found verbatim",batch_limit:"Batch exceeds its configured size",invalid_span:"Selected evidence does not belong to this record",inconsistent_labels:"Stance and complaint category contradict each other",missing_classification:"Required classification is missing"};
  return Object.prototype.hasOwnProperty.call(labels,code)?labels[code]!:"Local model request failed";
}
type Preview={calls?:number;durationMs?:number;startedAt?:string;completedAt?:string;inputCount:number;analyzedCount:number;truncated:boolean;stages:{id:string;inputCount:number;matchedCount:number;outputCount:number;aiSucceeded?:number;aiFailed?:number;aiUnlabeled?:number;aiMetrics?:AIMetrics;model?:string;sample:JsonObject[];actions:{action:Output;recordCount:number;status:string}[]}[]};
const blankStage=(id:string,input:string):Stage=>({id,name:"New processing step",input,rules:{match:"all",conditions:[]},groupBy:[],outputs:[]});
const aiStarter:Definition={version:1,maxAiCalls:600,maxRunMinutes:1440,stages:[
  {...blankStage("classify","project"),name:"Classify reviews with local AI",ai:reviewAI,rules:{match:"all",conditions:[{field:"metadata.record_kind",operator:"equals",value:"review"}]}},
  {...blankStage("payment","classify"),name:"Independently verify firsthand payment",ai:paymentAI},
  {...blankStage("paid","payment"),name:"Keep explicit payment evidence",rules:{match:"all",conditions:[{field:"ai.payment.values.payment",operator:"equals",value:"explicitly_paid"}]}},
  {...blankStage("complaints","classify"),name:"Keep verified classifications of complaints",rules:{match:"any",conditions:[{field:"ai.classify.values.stance",operator:"equals",value:"problem"},{field:"ai.classify.values.stance",operator:"equals",value:"mixed"}]}},
  {...blankStage("groups","complaints"),name:"Group complaints by store, app and issue",groupBy:[{field:"source",as:"store"},{field:"product",as:"product"},{field:"app",as:"app"},{field:"ai.classify.values.issue",as:"issue"}]},
  {...blankStage("recurring","groups"),name:"Find recurring complaints",rules:{match:"all",conditions:[{field:"count",operator:"atLeast",value:3}]}}
]};
const starter:Definition={version:1,stages:[
  {id:"complaints",name:"Find user complaints",input:"project",rules:{match:"any",conditions:[{field:"review.stance",operator:"equals",value:"problem"},{field:"review.stance",operator:"equals",value:"mixed"}]},groupBy:[],outputs:[]},
  {id:"themes",name:"Group complaints by product and recurring problem",input:"complaints",rules:{match:"all",conditions:[]},groupBy:[{field:"source",as:"store"},{field:"product",as:"product"},{field:"app",as:"app"},{field:"review.problemKey",as:"problem"}],outputs:[]},
  {id:"recurring",name:"Find problems reported at least three times",input:"themes",rules:{match:"all",conditions:[{field:"count",operator:"atLeast",value:3}],},groupBy:[],outputs:[]},
]};
const fields=[
  ["source","Source"],["title","Title"],["text","Original record text"],["summary","Summary"],["app","App"],["product","Product ID"],
  ["review.stance","Review stance"],["review.problemKey","Problem category"],["review.problem","Complaint"],
  ["review.paymentEvidence","Payment evidence"],["review.outcome","Outcome"],["market.rating","Average rating"],
  ["market.ratingCount","Rating count (Apple proxy)"],["market.downloadsLowerBound","Google Play download lower bound"],
  ["metadata.record_kind","Record type"],["count","Grouped record count"],
] as const;
const outputLabels:Record<Output,string>={notification:"Notification",email:"Email",api:"Call an API"};
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as JsonObject;
const object=(value:unknown):JsonObject|null=>value&&typeof value==="object"&&!Array.isArray(value)?value as JsonObject:null;
const resultValue=(value:unknown)=>value===null||value===undefined?"Not supplied":typeof value==="object"?JSON.stringify(value):String(value);

function DatasetResultRecords({records,stageNames}:{records:JsonObject[];stageNames:Record<string,string>}){
  if(!records.length)return <p>No matching records.</p>;
  return <div className="dataset-record-list">{records.map((record,i)=>{
    const group=object(record.group), ai=object(record.ai);
    const title=typeof record.title==="string"&&record.title?record.title:group?"Grouped records":"Record "+(i+1);
    return <article className="dataset-result-record" key={String(record.id??i)}>
      <div className="dataset-record-title"><strong>{title}</strong>{typeof record.count==="number"&&<span>{record.count} records</span>}</div>
      {!group&&<small>{[record.app,record.source].filter(v=>typeof v==="string"&&v).join(" · ")}</small>}
      {group&&<dl>{Object.entries(group).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{resultValue(value)}</dd></div>)}</dl>}
      {ai&&Object.entries(ai).map(([key,value])=>{const output=object(value);if(!output)return null;const values=object(output.values);return <section key={key} className="dataset-record-ai">
        <div><strong>{stageNames[key]??key}</strong><span data-status={output.status==="failed"?"failed":"succeeded"}>{resultValue(output.status)}</span></div>
        {values&&<dl>{Object.entries(values).map(([field,label])=><div key={field}><dt>{field}</dt><dd>{resultValue(label)}</dd></div>)}</dl>}
        {typeof output.evidenceQuote==="string"&&output.evidenceQuote&&<blockquote>{output.evidenceQuote}</blockquote>}
        {typeof output.failureCode==="string"&&<p>{aiFailureLabel(output.failureCode)}</p>}
      </section>;})}
      {typeof record.text==="string"&&record.text&&<details><summary>Original record text</summary><p className="dataset-record-text">{record.text}</p></details>}
      <details><summary>Raw record</summary><pre className="dataset-sample">{JSON.stringify(record,null,2)}</pre></details>
    </article>;
  })}</div>;
}
function Field({label,value,onChange,options,id}:{label:string;value:string;onChange:(v:string)=>void;options:readonly (readonly [string,string])[];id:string}){
  const isCustom=!options.some(([v])=>v===value);
  return <div className="dataset-field"><label><span>{label}</span><select value={isCustom?"__custom":value} onChange={e=>onChange(e.target.value==="__custom"?"":e.target.value)}>
    {options.map(([v,l])=><option key={v} value={v}>{l}</option>)}<option value="__custom">Custom field path…</option>
  </select></label>{isCustom&&<label><span>Field path</span><input aria-label={label+" path"} id={id} value={value} placeholder="extraction.customer.status" onChange={e=>onChange(e.target.value)} required /></label>}</div>;
}

export function DatasetWorkflowEditor({api,workspaceId,projectId}:{api:ResultActionApi;workspaceId:string;projectId:string}){
  const [name,setName]=useState("Recurring app complaints");
  const [definition,setDefinition]=useState<Definition>(starter);
  const [schedule,setSchedule]=useState<Schedule>("manual");
  const [saved,setSaved]=useState<Saved|null>(null);
  const [preview,setPreview]=useState<Preview|null>(null);
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState("loading");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [selectedId,setSelectedId]=useState("project");
  const inspectorRef=useRef<HTMLElement>(null);
  const graphRef=useRef<HTMLDivElement>(null);
  const [inspectorTab,setInspectorTab]=useState<"setup"|"rules"|"ai"|"output"|"results">("setup");
  const [inspection,setInspection]=useState<{stageId:string;offset:number;total:number;records:JsonObject[]}|null>(null);
  const running=saved?.run_status==="running"||saved?.run_status==="queued";
  const hasAI=definition.stages.some(s=>s.ai);

  const session=useRef(new AbortController());
  const request=(operation:"dataset-load"|"dataset-save"|"dataset-preview"|"dataset-run"|"dataset-results",payload:JsonObject={})=>api(operation,{workspaceId,projectId,...payload},session.current.signal);
  const apply=(value:Saved|null,replace:boolean)=>{
    setSaved(value);
    if(value&&replace){setDefinition(value.definition);setName(value.name);setSchedule(value.schedule);setSelectedId(current=>value.definition.stages.some(s=>s.id===current)?current:"project");}
    if(replace)setPreview(value?.run_status==="running"||value?.run_status==="queued"||value?.run_status==="failed"?null:value?.last_run??null);
    setReady(true);
  };
  useEffect(()=>{
    const ctl=new AbortController();session.current=ctl;setReady(false);setBusy("loading");setError("");setSelectedId("project");setInspectorTab("setup");setInspection(null);
    void api("dataset-load",{workspaceId,projectId},ctl.signal).then(reply=>{
      if(!ctl.signal.aborted)apply((reply.datasetWorkflow??null) as unknown as Saved|null,true);
    }).catch(e=>{if(!ctl.signal.aborted)setError(e instanceof Error?e.message:"Workflow could not load.");})
      .finally(()=>{if(!ctl.signal.aborted)setBusy("");});
    return()=>ctl.abort();
  },[api,workspaceId,projectId]);
  function edit(next:Definition){setDefinition(next);setPreview(null);setInspection(null);setNotice("");}
  function update(id:string,change:Partial<Stage>){edit({...definition,stages:definition.stages.map(s=>s.id===id?{...s,...change}:s)});}
  function append(input:string){
    if(definition.stages.length>=12||running||busy)return;
    let n=1;while(definition.stages.some(s=>s.id==="step-"+n))n++;
    edit({...definition,stages:[...definition.stages,blankStage("step-"+n,input)]});setSelectedId("step-"+n);setInspectorTab("setup");focusInspector();
  }
  async function perform(label:string,task:()=>Promise<void>){
    const ctl=session.current;setError("");setNotice("");setBusy(label);
    try{await task();}catch(e){if(!ctl.signal.aborted)setError(e instanceof Error?e.message:"Workflow could not complete.");}
    finally{if(!ctl.signal.aborted)setBusy("");}
  }
  useEffect(()=>{
    if(!running)return;
    let active=true;let timer:ReturnType<typeof setTimeout>;
    const refresh=async()=>{
      try{
        const reply=await api("dataset-load",{workspaceId,projectId},session.current.signal);
        if(active){const next=reply.datasetWorkflow as unknown as Saved;setSaved(next);if(next?.run_status==="succeeded")setPreview(next.last_run??null);}
      }catch{ /* next poll retries */ }
      if(active)timer=setTimeout(refresh,5000);
    };
    timer=setTimeout(refresh,5000);
    return()=>{active=false;clearTimeout(timer);};
  },[api,workspaceId,projectId,running]);
  async function inspect(stageId:string,offset:number){
    await perform("inspect",async()=>{const reply=await request("dataset-results",{stageId,offset});
      setInspection({stageId,offset,total:Number(reply.total??0),records:(reply.records??[]) as JsonObject[]});});
  }
  const dirty=!saved||name!==saved.name||schedule!==saved.schedule||JSON.stringify(definition)!==JSON.stringify(saved.definition);
  const valid=Boolean(name.trim())&&definition.stages.every(s=>s.name.trim()&&s.rules.conditions.every(r=>/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+){0,7}$/.test(r.field)&&
    (r.operator==="exists"||r.value!==undefined&&r.value!==""&&(typeof r.value!=="number"||Number.isFinite(r.value))))&&
    (!s.ai||s.ai.instruction.trim()&&s.ai.inputFields.length>0&&s.ai.inputFields.every(f=>/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+){0,7}$/.test(f))&&s.ai.fields.length>0&&s.ai.fields.every(f=>/^[a-z][a-z0-9_-]{0,39}$/.test(f.name)&&(f.type!=="enum"||(f.values??[]).length>=2&&(f.values??[]).every(v=>v.trim())))&&s.groupBy.length===0)&&s.groupBy.every(g=>g.field&&/^[a-z][a-z0-9_-]{0,39}$/.test(g.as))&&new Set(s.groupBy.map(g=>g.as)).size===s.groupBy.length);
  const selected=definition.stages.find(s=>s.id===selectedId);
  const selectedKey=selected?.id??"project";
  const progress=saved?.run_progress;
  // Legacy completed runs stored start and finish times but not durationMs.
  const legacyDuration=preview?.startedAt&&saved?.last_run_at?Date.parse(saved.last_run_at)-Date.parse(preview.startedAt):undefined;
  const elapsed=preview?.durationMs??(legacyDuration!==undefined&&Number.isFinite(legacyDuration)&&legacyDuration>=0?legacyDuration:undefined);
  const groupedOutput=(stage:Stage):boolean=>Boolean(stage.groupBy.length||definition.stages.find(t=>t.id===stage.input&&groupedOutput(t)));
  const stageNames=Object.fromEntries(definition.stages.map(stage=>[stage.id,stage.name]));
  const focusInspector=()=>{if(typeof window!=="undefined"&&window.matchMedia("(max-width:1190px)").matches)requestAnimationFrame(()=>inspectorRef.current?.scrollIntoView({block:"start"}));};
  const nodes:WorkflowNode[]=definition.stages.map((stage,index)=>{
    const result=preview?.stages.find(item=>item.id===stage.id);
    let state:WorkflowNode["state"]="draft";
    if(!dirty&&saved?.run_status==="failed"&&progress)state=index<progress.stageIndex?"complete":index===progress.stageIndex?"failed":"waiting";
    else if(running&&progress){state=index<progress.stageIndex?"complete":index===progress.stageIndex?"running":"waiting";}
    else if(running)state="waiting";
    else if(result)state=(result.aiFailed??0)>0?"warning":"complete";
    else if(saved?.run_status==="succeeded"&&!dirty)state="complete";
    return {id:stage.id,input:stage.input,name:stage.name,
      kind:stage.ai?"ai":stage.groupBy.length?"aggregate":stage.rules.conditions.length?"filter":"transform",
      detail:stage.ai?`${stage.ai.model} · ${stage.ai.fields.length} output ${stage.ai.fields.length===1?"field":"fields"}`:stage.groupBy.length?`Group by ${stage.groupBy.map(g=>g.as).join(", ")}`:stage.rules.conditions.length?`${stage.rules.conditions.length} ${stage.rules.conditions.length===1?"rule":"rules"} · match ${stage.rules.match}`:"All input records",
      state,count:result?.outputCount,unit:groupedOutput(stage)?"groups":"records",outputs:stage.outputs.map(action=>outputLabels[action])};
  });
  const selectNode=(id:string)=>{setSelectedId(id);setInspectorTab("setup");focusInspector();};
  const locked=running||Boolean(busy);
  return <div className="dataset-workflow-editor">
    <div className="dataset-workflow-intro">
      <h2>Build a multi-stage workflow</h2>
      <p>Connect processing steps to create branches, apply rules, and refine datasets.</p>
    </div>
    {error&&<p className="error-banner" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {!ready?<button className="button subtle" disabled={Boolean(busy)} onClick={()=>void perform("loading",async()=>apply((await request("dataset-load")).datasetWorkflow as unknown as Saved|null,true))}>{busy?"Loading workflow…":"Retry loading"}</button>:<>
      <div className="dataset-workflow-toolbar"><label><span>Workflow name</span><input disabled={locked} value={name} maxLength={100} onChange={e=>setName(e.target.value)} /></label>
       <label><span>Evaluate</span><select disabled={locked} value={schedule} onChange={e=>setSchedule(e.target.value as Schedule)}><option value="manual">Manually (no schedule)</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label>
       <div className="dataset-toolbar-actions"><button className="button subtle" disabled={locked} onClick={()=>{edit(structuredClone(aiStarter));selectNode("project");}}>Use local AI review analysis template</button>
       <button className="button subtle" disabled={Boolean(busy)||!valid||hasAI||running} onClick={()=>void perform("preview",async()=>{
         const reply=await request("dataset-preview",{definition:json(definition)});if(!session.current.signal.aborted)setPreview(reply as unknown as Preview);
       })}>{busy==="preview"?"Evaluating…":"Preview on project data"}</button>
       <button className="button primary" disabled={Boolean(busy)||!valid||!dirty||running} onClick={()=>void perform("save",async()=>{
         const reply=await request("dataset-save",{name:name.trim(),definition:json(definition),revision:saved?.revision??0,schedule});
         const next=reply.datasetWorkflow as unknown as Saved; apply(next,true);setNotice(schedule==="manual"?"Workflow saved.":"Workflow saved; automatic dataset evaluation is scheduled.");
       })}>{busy==="save"?"Saving…":schedule==="manual"?"Save workflow":"Save & schedule"}</button>
       <button className="button primary" disabled={Boolean(busy)||!valid||dirty||running} onClick={()=>void perform("run",async()=>{
         const reply=await request("dataset-run",{revision:saved!.revision});setSaved(reply.datasetWorkflow as unknown as Saved);setPreview(null);setInspection(null);setNotice("Background run queued.");
       })}>{running?"Running…":"Run saved workflow"}</button></div>
      </div>
      {hasAI&&<p className="dataset-workflow-note">AI stages use the platform's local Ollama models. Save the workflow and run it in the background; no paid model is called. Failed records remain in the result with a failed status.</p>}
      {saved?.run_status&&saved.run_status!=="idle"&&<div role="status" className="dataset-workflow-history"><strong>Run: {saved.run_status==="succeeded"?(saved.last_run?.stages.some(s=>(s.aiFailed??0)>0)?"completed with AI failures":"completed"):saved.run_status}</strong>{saved.run_progress&&<span> · {saved.run_progress.stageName??"All steps"} · Step {Math.min(saved.run_progress.stageIndex+1,saved.run_progress.stageCount)} of {saved.run_progress.stageCount} · {saved.run_progress.processed}/{saved.run_progress.total} records checkpointed · {saved.run_progress.calls} local calls</span>}
        {saved.run_progress?.aiSucceeded!==undefined&&<p>{saved.run_progress.aiSucceeded} validated responses ({saved.run_progress.aiUnlabeled??0} with no labels) · {saved.run_progress.aiFailed??0} failed{saved.run_progress.repairPending?` · ${saved.run_progress.repairPending} pending repair`:""}{saved.run_progress.attempt?" · Retrying current batch":""}</p>}
        {saved.run_progress?.aiMetrics&&<p>{saved.run_progress.aiMetrics.initialCalls} initial / retry calls · {saved.run_progress.aiMetrics.repairCalls} repair calls · {saved.run_progress.aiMetrics.repairRows} repaired rows · {duration(saved.run_progress.aiMetrics.modelElapsedMs)} inference time</p>}
        {saved.run_progress?.lastBatchError&&<p>Most recent AI error: {aiFailureLabel(saved.run_progress.lastBatchError.code)} · attempt {saved.run_progress.lastBatchError.attempt} · {Math.round(saved.run_progress.lastBatchError.elapsedMs/1000)}s</p>}
      </div>}
      <p className="dataset-workflow-note">Notifications, email, and API routes are preview-only in this version. Scheduled evaluations save their latest result without contacting recipients or external services.</p>
      {saved&&<div className="dataset-workflow-history"><span>{saved.last_run_at?`Last completed evaluation: ${new Date(saved.last_run_at).toLocaleString()}`:"No completed evaluation yet"}{saved.last_error?" · "+saved.last_error:""}</span>
        {saved.next_run_at&&<span>Next: {new Date(saved.next_run_at).toLocaleString()}</span>}
        <button className="button subtle" disabled={Boolean(busy)||dirty} onClick={()=>void perform("refresh",async()=>apply((await request("dataset-load")).datasetWorkflow as unknown as Saved|null,true))}>Refresh saved result</button></div>}
      <div className="dataset-workbench">
      <div ref={graphRef} className="dataset-graph-container">
      <DatasetWorkflowGraph nodes={nodes} selected={selectedKey} onSelect={selectNode} onAdd={append}
        allowAdd={!locked&&definition.stages.length<12} inputCount={preview?.inputCount??(progress?.stageIndex===0?progress.inputCount:undefined)}
        status={running&&progress?<div className="dataset-graph-progress"><div><strong>{progress.stageName??"Processing"}</strong><span>Step {Math.min(progress.stageIndex+1,progress.stageCount)} / {progress.stageCount}</span></div><progress aria-label={progress.repairPending?"Repair pass in progress":"Current step progress"} value={progress.repairPending?undefined:Math.min(progress.processed,progress.total)} max={Math.max(1,progress.total)}/><small>{progress.processed}/{progress.total} records · {progress.calls} local calls{progress.repairPending? ` · ${progress.repairPending} repairs pending`:""}</small></div>:undefined}/>
      </div>
      <aside ref={inspectorRef} id="dataset-stage-inspector" className="dataset-inspector" aria-label="Selected workflow node">
      <button type="button" className="button subtle dataset-back-to-map" onClick={()=>graphRef.current?.scrollIntoView({block:"start"})}>↑ Back to workflow map</button>
      {!selected?<article className="dataset-source-card">
        <div><small>INPUT DATASET</small><h3>Project records</h3><p>Collected results from this project, with structured extraction and source metadata where available.</p></div>
        {hasAI&&<fieldset disabled={locked}><legend>Local AI run budget</legend><label><span>Maximum model calls (including repairs)</span><input type="number" min={1} max={600} value={definition.maxAiCalls??600} onChange={e=>edit({...definition,maxAiCalls:Math.max(1,Math.min(600,Math.round(Number(e.target.value)||1)))})}/></label><label><span>Maximum run time (minutes)</span><input type="number" min={1} max={1440} value={definition.maxRunMinutes??1440} onChange={e=>edit({...definition,maxRunMinutes:Math.max(1,Math.min(1440,Math.round(Number(e.target.value)||1)))})}/></label><small>Repairs are limited to preserve calls for later steps. Exceeding the run budget stops the run.</small></fieldset>}
        {elapsed!==undefined&&<p>{preview?.calls??0} local model calls · {duration(elapsed)} total elapsed</p>}
        {preview&&<div className="dataset-count"><strong>{preview.inputCount}</strong><span>{preview.analyzedCount} analyzed{preview.truncated?" · preview limited to 2,000":""}</span></div>}
        <button className="button primary" disabled={locked||definition.stages.length>=12} onClick={()=>append("project")}>Add processing step</button>
        <div className="dataset-inspector-connections"><strong>Connected steps</strong>{definition.stages.filter(s=>s.input==="project").map(node=><button type="button" key={node.id} onClick={()=>selectNode(node.id)}>{node.name} →</button>)}</div>
      </article>:definition.stages.filter(s=>s.id===selectedId).map(s=>{
        const i=definition.stages.indexOf(s);
        const parent=definition.stages.find(t=>t.id===s.input);
        const result=preview?.stages.find(t=>t.id===s.id);
        const shape=(id:string):Stage|undefined=>{
          const item=definition.stages.find(t=>t.id===id);
          return item?.groupBy.length?item:item?shape(item.input):undefined;
        };
        const groupShape=shape(s.input);
        const groupFields=(groupShape?.groupBy??[]).map(g=>["group."+g.as,g.as] as const);
        const canDelete=definition.stages.length>1&&!definition.stages.some(t=>t.input===s.id);
        const choices=[...(groupShape?[["count","Grouped record count"] as const,...groupFields]:fields)];
        const parentStages:Stage[]=[];let previous=parent;while(previous){parentStages.push(previous);if(previous.groupBy.length)break;previous=definition.stages.find(t=>t.id===previous!.input);}
        const aiFields=parentStages.flatMap(t=>t.ai?[...t.ai.fields.map(f=>["ai."+t.id+".values."+f.name,t.name+" · "+f.name] as const),["ai."+t.id+".status",t.name+" · status"] as const]:[]);
        const inputChoices=[...choices,...aiFields];
        const tabOptions=[["setup","Setup"],["rules","Rules"],["ai","AI"],["output","Output"],["results","Results"]] as const;
        return <section key={s.id} className="dataset-step">
          <article className="dataset-stage-card" aria-label={s.name}>
            <div className="dataset-inspector-heading"><div><small>PROCESSING STEP {i+1}</small><h3>{s.name||"Untitled step"}</h3></div><button type="button" className="button subtle" disabled={locked||definition.stages.length>=12} onClick={()=>append(s.id)}>+ Branch</button></div>
            <div className="dataset-inspector-connections"><small>Receives from</small><button type="button" onClick={()=>selectNode(s.input)}>{parent?.name??"Project records"} ↗</button>{result&&<small>{result.inputCount} input · {result.outputCount} output</small>}</div>
            <div className="dataset-inspector-tabs" role="group" aria-label="Stage configuration">{tabOptions.map(([id,label])=><button type="button" key={id} aria-pressed={inspectorTab===id} onClick={()=>setInspectorTab(id)}>{label}</button>)}</div>
            {inspectorTab!=="results"&&<fieldset className="dataset-config-fields" disabled={locked}>
            {inspectorTab==="setup"&&<><label><span>Step name</span><input value={s.name} maxLength={100} onChange={e=>update(s.id,{name:e.target.value})}/></label>
            <label><span>Input dataset</span><select value={s.input} onChange={e=>update(s.id,{input:e.target.value})}><option value="project">Project records</option>{definition.stages.slice(0,i).map(t=><option key={t.id} value={t.id}>{t.name} — output</option>)}</select></label>
            <button className="button subtle" disabled={!canDelete} title={canDelete?"Remove step":"Remove its downstream steps first"} onClick={()=>{edit({...definition,stages:definition.stages.filter(x=>x.id!==s.id)});selectNode(s.input);}}>Remove step</button></>}
            {inspectorTab==="rules"&&<fieldset><legend>Rules</legend><label><span>Keep records matching</span><select value={s.rules.match} onChange={e=>update(s.id,{rules:{...s.rules,match:e.target.value as "all"|"any"}})}><option value="all">All rules</option><option value="any">Any rule</option></select></label>
              {s.rules.conditions.map((r,j)=>{
                const change=(rule:Rule)=>update(s.id,{rules:{...s.rules,conditions:s.rules.conditions.map((x,k)=>k===j?rule:x)}});
                return <div className="dataset-rule-row" key={j}>
                  <Field label="Field" value={r.field} onChange={field=>change({...r,field})} options={inputChoices} id={s.id+"-rule-"+j}/>
                  <label><span>Condition</span><select value={r.operator} onChange={e=>{
                    const operator=e.target.value as Operator;change(operator==="exists"?{field:r.field,operator}:{field:r.field,operator,value:operator==="atLeast"||operator==="atMost"?0:""});
                  }}><option value="exists">Has a value</option><option value="equals">Equals</option><option value="contains">Contains</option><option value="atLeast">At least</option><option value="atMost">At most</option></select></label>
                  {r.operator!=="exists"&&<div className="dataset-field">
                    {r.operator==="equals"&&<label><span>Value type</span><select value={r.value===null?"null":typeof r.value==="number"?"number":typeof r.value==="boolean"?"boolean":"text"} onChange={e=>change({...r,value:e.target.value==="null"?null:e.target.value==="boolean"?true:e.target.value==="number"?0:""})}><option value="text">Text</option><option value="number">Number</option><option value="boolean">True / false</option><option value="null">Null</option></select></label>}
                    {typeof r.value==="boolean"&&r.operator==="equals"?<label><span>Value</span><select value={String(r.value)} onChange={e=>change({...r,value:e.target.value==="true"})}><option value="true">True</option><option value="false">False</option></select></label>:r.value===null&&r.operator==="equals"?null:
                    <label><span>Value</span><input type={typeof r.value==="number"||r.operator==="atLeast"||r.operator==="atMost"?"number":"text"} value={String(r.value??"")} onChange={e=>change({...r,value:e.target.type==="number"?e.target.value===""?undefined:Number(e.target.value):e.target.value})}/></label>}
                  </div>}
                  <button className="button subtle" onClick={()=>update(s.id,{rules:{...s.rules,conditions:s.rules.conditions.filter((_,k)=>k!==j)}})}>Remove rule</button>
                </div>;
              })}
              {!s.rules.conditions.length&&<small>No filter — all input records pass through.</small>}
              <button className="button subtle" disabled={s.rules.conditions.length>=20} onClick={()=>update(s.id,{rules:{...s.rules,conditions:[...s.rules.conditions,{field:inputChoices[0]?.[0]??"title",operator:"exists"}]}})}>+ Add rule</button>
            </fieldset>}
            {inspectorTab==="ai"&&<fieldset><legend>AI processing</legend>
              <label className="checkbox-row"><input type="checkbox" checked={Boolean(s.ai)} onChange={e=>{if(e.target.checked)update(s.id,{ai:{model:"qwen3:14b",instruction:"Describe the relevant information in each input record.",inputFields:[inputChoices.find(([field])=>field==="text")?.[0]??inputChoices[0]?.[0]??"summary"],batchSize:5,evidenceMode:"span",repairBatchSize:3,fields:[{name:"result",type:"text"}]},groupBy:[]});else {const {ai:_,...rest}=s;edit({...definition,stages:definition.stages.map(t=>t.id===s.id?rest:t)});}}}/>Use a local AI model to enrich each matching record</label>
              {s.ai&&(()=>{const ai=s.ai;const set=(change:Partial<AI>)=>update(s.id,{ai:{...ai,...change}});return <>
                <label><span>Local model</span><select value={ai.model} onChange={e=>set({model:e.target.value as AI["model"]})}><option value="qwen3:14b">Qwen 3 14B</option><option value="llama3.1:8b">Llama 3.1 8B</option><option value="deepseek-r1:14b">DeepSeek R1 14B</option></select></label>
                <label><span>Task profile</span><select value={ai.profile??"general"} onChange={e=>{const profile=e.target.value as AI["profile"];if(profile==="review-classification"||profile==="review-payment"){const preset=profile==="review-classification"?reviewAI:paymentAI;set({...structuredClone(preset),model:ai.model,inputFields:ai.inputFields});}else set({profile:"general"});}}><option value="general">General / custom extraction</option><option value="review-classification">Review complaints and stance</option><option value="review-payment">Firsthand payment verification</option></select></label>
                {ai.profile&&ai.profile!=="general"&&<small>Uses a built-in review rubric and validates label consistency. Select General to customize the output schema.</small>}
                <label><span>Instructions</span><textarea value={ai.instruction} maxLength={2000} rows={4} onChange={e=>set({instruction:e.target.value})}/></label>
                <label><span>Batch size (1–8)</span><input type="number" min={1} max={8} value={ai.batchSize} onChange={e=>{const batchSize=Math.max(1,Math.min(8,Math.round(Number(e.target.value)||1)));set({batchSize,repairBatchSize:Math.min(batchSize,ai.repairBatchSize??1)});}}/></label>
                <label><span>Evidence format</span><select disabled={Boolean(ai.profile&&ai.profile!=="general")} value={ai.evidenceMode??"quote"} onChange={e=>set({evidenceMode:e.target.value as AI["evidenceMode"]})}><option value="span">Select a source span (recommended)</option><option value="quote">Copy a verbatim quote (legacy)</option></select></label>
                <label className="checkbox-row"><input type="checkbox" disabled={Boolean(ai.profile&&ai.profile!=="general")} checked={ai.requireEvidence===true} onChange={e=>set({requireEvidence:e.target.checked})}/>Require source evidence for supported labels</label>
                <label><span>Repair batch size</span><input type="number" min={1} max={ai.batchSize} value={ai.repairBatchSize??1} onChange={e=>set({repairBatchSize:Math.max(1,Math.min(ai.batchSize,Math.round(Number(e.target.value)||1)))})}/></label>
                <label><span>Maximum rows to repair (0 disables)</span><input type="number" min={0} max={2000} value={ai.repairLimit??2000} onChange={e=>set({repairLimit:Math.max(0,Math.min(2000,Math.round(Number(e.target.value)||0)))})}/></label>
                <p className="dataset-workflow-note">Only selected fields are sent to the internal Ollama model. In span mode the worker resolves the selected span into exact source text. Review profiles permit evidence-free neutral or absence-of-payment labels; complaint and positive payment labels require evidence.</p>
                {ai.inputFields.map((field,j)=><div className="dataset-group-row" key={j}><Field label="Input field" id={s.id+"-ai-input-"+j} options={inputChoices} value={field} onChange={value=>set({inputFields:ai.inputFields.map((x,k)=>k===j?value:x)})}/><button className="button subtle" disabled={ai.inputFields.length===1} onClick={()=>set({inputFields:ai.inputFields.filter((_,k)=>k!==j)})}>Remove</button></div>)}
                <button className="button subtle" disabled={ai.inputFields.length>=6} onClick={()=>set({inputFields:[...ai.inputFields,"summary"]})}>+ Input field</button>
                <fieldset disabled={Boolean(ai.profile&&ai.profile!=="general")}><legend>Output schema</legend>{ai.fields.map((f,j)=>{const change=(value:AIField)=>set({fields:ai.fields.map((x,k)=>k===j?value:x)});return <div className="dataset-rule-row" key={j}>
                  <label><span>Output field</span><input value={f.name} onChange={e=>change({...f,name:e.target.value})}/></label>
                  <label><span>Type</span><select value={f.type} onChange={e=>change(e.target.value==="enum"?{name:f.name,type:"enum",values:["yes","no"]}:{name:f.name,type:e.target.value as AIField["type"]})}><option value="enum">Choose a label</option><option value="text">Text</option><option value="number">Number</option><option value="boolean">True / false</option></select></label>
                  {f.type==="enum"&&<label><span>Allowed values (comma separated)</span><input value={f.values?.join(",")??""} onChange={e=>change({...f,values:e.target.value.split(",").map(v=>v.trim())})}/></label>}
                  <button className="button subtle" disabled={ai.fields.length===1} onClick={()=>set({fields:ai.fields.filter((_,k)=>k!==j)})}>Remove</button></div>;})}
                <button className="button subtle" disabled={ai.fields.length>=6} onClick={()=>set({fields:[...ai.fields,{name:"field-"+(ai.fields.length+1),type:"text"}]})}>+ Output field</button></fieldset>
              </>;})()}
            </fieldset>}
            {inspectorTab==="output"&&<><fieldset disabled={Boolean(s.ai)}><legend>Shape the output</legend><p className="dataset-workflow-note">{s.groupBy.length?"Group matching records and calculate the number of records in each group. The next step can filter those counts.":"Keep individual matching records, or aggregate by fields."}</p>
              {s.groupBy.map((g,j)=><div key={j} className="dataset-group-row"><Field label="Group by" id={s.id+"-group-"+j} options={inputChoices} value={g.field} onChange={field=>update(s.id,{groupBy:s.groupBy.map((x,k)=>k===j?{...x,field}:x)})}/><label><span>Output field name</span><input value={g.as} onChange={e=>update(s.id,{groupBy:s.groupBy.map((x,k)=>k===j?{...x,as:e.target.value}:x)})}/></label><button className="button subtle" onClick={()=>update(s.id,{groupBy:s.groupBy.filter((_,k)=>k!==j)})}>Remove</button></div>)}
              <button className="button subtle" disabled={s.groupBy.length>=5} onClick={()=>update(s.id,{groupBy:[...s.groupBy,{field:inputChoices[0]?.[0]??"source",as:"field-"+(s.groupBy.length+1)}]})}>+ Group by field</button>
            </fieldset>
            <fieldset><legend>Also use these results (preview only)</legend><div className="dataset-output-actions">{(Object.keys(outputLabels) as Output[]).map(action=><label className="checkbox-row" key={action}><input type="checkbox" checked={s.outputs.includes(action)} onChange={e=>update(s.id,{outputs:e.target.checked?[...s.outputs,action]:s.outputs.filter(x=>x!==action)})}/><span>{outputLabels[action]}</span></label>)}</div>
            </fieldset></>}
            </fieldset>}
            {inspectorTab==="results"&&<div className="dataset-results-panel">
            {result?<div className="dataset-result-metrics"><div><small>Input</small><strong>{result.inputCount}</strong></div><div><small>Matched</small><strong>{result.matchedCount}</strong></div><div><small>Output</small><strong>{result.outputCount}</strong></div></div>:running?<p role="status">{progress?.stageIndex===i?`Processing ${progress.processed} of ${progress.total} records.`:"Results will be available when the workflow finishes."}</p>:<p>No results yet. Save and run this workflow to inspect its output.</p>}
            {result&&result.aiSucceeded!==undefined&&<p>{result.aiSucceeded} validated AI records · {result.aiFailed??0} failed · {result.aiUnlabeled??0} unlabeled · {result.model}</p>}
            {result?.aiMetrics&&<p>{result.aiMetrics.initialCalls} initial / retry calls · {result.aiMetrics.repairCalls} repair calls · {result.aiMetrics.repairRows} repair rows · {duration(result.aiMetrics.modelElapsedMs)} inference time</p>}
            {!dirty&&saved?.run_status==="succeeded"&&<button className="button subtle" disabled={Boolean(busy)} onClick={()=>void inspect(s.id,0)}>Inspect saved stage results</button>}
            {inspection?.stageId===s.id&&<div><p>{inspection.total} records · Showing {inspection.total?inspection.offset+1:0}–{Math.min(inspection.offset+10,inspection.total)}</p><DatasetResultRecords records={inspection.records} stageNames={stageNames}/>
              <button className="button subtle" disabled={inspection.offset===0||Boolean(busy)} onClick={()=>void inspect(s.id,Math.max(0,inspection.offset-10))}>Previous</button>
              <button className="button subtle" disabled={inspection.offset+10>=inspection.total||Boolean(busy)} onClick={()=>void inspect(s.id,inspection.offset+10)}>Next</button></div>}
            {result?.sample.length? <details><summary>Inspect sample output · {result.sample.length} records</summary><DatasetResultRecords records={result.sample} stageNames={stageNames}/></details>:null}
            </div>}
            <div className="dataset-inspector-connections"><strong>Output goes to</strong>{definition.stages.filter(t=>t.input===s.id).map(t=><button type="button" key={t.id} onClick={()=>selectNode(t.id)}>{t.name} →</button>)}{!definition.stages.some(t=>t.input===s.id)&&<small>No connected steps</small>}</div>
            <button className="button primary" disabled={locked||definition.stages.length>=12} onClick={()=>append(s.id)}>Continue with this output ↓</button>
          </article>
        </section>;
      })}
      </aside>
      </div>
    </>}
  </div>;
}
