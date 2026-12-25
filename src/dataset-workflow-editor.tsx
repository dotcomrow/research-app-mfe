import { useEffect, useRef, useState } from "react";
import type { JsonObject } from "@dotcomrow/shell-contract";
import type { ResultActionApi } from "./result-actions-client";

type Operator="exists"|"equals"|"contains"|"atLeast"|"atMost";
type Rule={field:string;operator:Operator;value?:string|number|boolean|null};
type Output="notification"|"email"|"api";
type Stage={id:string;name:string;input:string;rules:{match:"all"|"any";conditions:Rule[]};groupBy:{field:string;as:string}[];outputs:Output[]};
type Definition={version:1;stages:Stage[]};
type Schedule="manual"|"daily"|"weekly";
type Saved={id:string;name:string;revision:number;definition:Definition;schedule:Schedule;next_run_at?:string;last_run_at?:string;last_run?:Preview;last_error?:string};
type Preview={inputCount:number;analyzedCount:number;truncated:boolean;stages:{id:string;inputCount:number;matchedCount:number;outputCount:number;sample:JsonObject[];actions:{action:Output;recordCount:number;status:string}[]}[]};
const blankStage=(id:string,input:string):Stage=>({id,name:"New processing step",input,rules:{match:"all",conditions:[]},groupBy:[],outputs:[]});
const starter:Definition={version:1,stages:[
  {id:"complaints",name:"Find user complaints",input:"project",rules:{match:"any",conditions:[{field:"review.stance",operator:"equals",value:"problem"},{field:"review.stance",operator:"equals",value:"mixed"}]},groupBy:[],outputs:[]},
  {id:"themes",name:"Group complaints by product and recurring problem",input:"complaints",rules:{match:"all",conditions:[]},groupBy:[{field:"source",as:"store"},{field:"product",as:"product"},{field:"app",as:"app"},{field:"review.problemKey",as:"problem"}],outputs:[]},
  {id:"recurring",name:"Find problems reported at least three times",input:"themes",rules:{match:"all",conditions:[{field:"count",operator:"atLeast",value:3}],},groupBy:[],outputs:[]},
]};
const fields=[
  ["source","Source"],["title","Title"],["summary","Summary"],["app","App"],["product","Product ID"],
  ["review.stance","Review stance"],["review.problemKey","Problem category"],["review.problem","Complaint"],
  ["review.paymentEvidence","Payment evidence"],["review.outcome","Outcome"],["market.rating","Average rating"],
  ["market.ratingCount","Rating count (Apple proxy)"],["market.downloadsLowerBound","Google Play download lower bound"],
  ["metadata.record_kind","Record type"],["count","Grouped record count"],
] as const;
const outputLabels:Record<Output,string>={notification:"Notification",email:"Email",api:"Call an API"};
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as JsonObject;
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
  const session=useRef(new AbortController());
  const request=(operation:"dataset-load"|"dataset-save"|"dataset-preview",payload:JsonObject={})=>api(operation,{workspaceId,projectId,...payload},session.current.signal);
  const apply=(value:Saved|null,replace:boolean)=>{
    setSaved(value);
    if(value&&replace){setDefinition(value.definition);setName(value.name);setSchedule(value.schedule);}
    if(replace)setPreview(value?.last_run??null);
    setReady(true);
  };
  useEffect(()=>{
    const ctl=new AbortController();session.current=ctl;setReady(false);setBusy("loading");setError("");
    void api("dataset-load",{workspaceId,projectId},ctl.signal).then(reply=>{
      if(!ctl.signal.aborted)apply((reply.datasetWorkflow??null) as unknown as Saved|null,true);
    }).catch(e=>{if(!ctl.signal.aborted)setError(e instanceof Error?e.message:"Workflow could not load.");})
      .finally(()=>{if(!ctl.signal.aborted)setBusy("");});
    return()=>ctl.abort();
  },[api,workspaceId,projectId]);
  function edit(next:Definition){setDefinition(next);setPreview(null);setNotice("");}
  function update(id:string,change:Partial<Stage>){edit({...definition,stages:definition.stages.map(s=>s.id===id?{...s,...change}:s)});}
  function append(input:string){
    if(definition.stages.length>=12)return;
    let n=1;while(definition.stages.some(s=>s.id==="step-"+n))n++;
    edit({...definition,stages:[...definition.stages,blankStage("step-"+n,input)]});
  }
  async function perform(label:string,task:()=>Promise<void>){
    const ctl=session.current;setError("");setNotice("");setBusy(label);
    try{await task();}catch(e){if(!ctl.signal.aborted)setError(e instanceof Error?e.message:"Workflow could not complete.");}
    finally{if(!ctl.signal.aborted)setBusy("");}
  }
  const dirty=!saved||name!==saved.name||schedule!==saved.schedule||JSON.stringify(definition)!==JSON.stringify(saved.definition);
  const valid=Boolean(name.trim())&&definition.stages.every(s=>s.name.trim()&&s.rules.conditions.every(r=>/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+){0,7}$/.test(r.field)&&
    (r.operator==="exists"||r.value!==undefined&&r.value!==""&&(typeof r.value!=="number"||Number.isFinite(r.value))))&&
    s.groupBy.every(g=>g.field&&/^[a-z][a-z0-9_-]{0,39}$/.test(g.as))&&new Set(s.groupBy.map(g=>g.as)).size===s.groupBy.length);
  return <div className="dataset-workflow-editor">
    <div className="dataset-workflow-intro">
      <h2>Build a multi-stage workflow</h2>
      <p>Each step receives a dataset, applies its own rules, and produces a new dataset. Connect any earlier output to another step to refine, group, or branch your research.</p>
    </div>
    {error&&<p className="error-banner" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {!ready?<button className="button subtle" disabled={Boolean(busy)} onClick={()=>void perform("loading",async()=>apply((await request("dataset-load")).datasetWorkflow as unknown as Saved|null,true))}>{busy?"Loading workflow…":"Retry loading"}</button>:<>
      <div className="dataset-workflow-toolbar"><label><span>Workflow name</span><input value={name} maxLength={100} onChange={e=>setName(e.target.value)} /></label>
       <label><span>Evaluate</span><select value={schedule} onChange={e=>setSchedule(e.target.value as Schedule)}><option value="manual">Manually (no schedule)</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label>
       <button className="button subtle" disabled={Boolean(busy)||!valid} onClick={()=>void perform("preview",async()=>{
         const reply=await request("dataset-preview",{definition:json(definition)});if(!session.current.signal.aborted)setPreview(reply as unknown as Preview);
       })}>{busy==="preview"?"Evaluating…":"Preview on project data"}</button>
       <button className="button primary" disabled={Boolean(busy)||!valid||!dirty} onClick={()=>void perform("save",async()=>{
         const reply=await request("dataset-save",{name:name.trim(),definition:json(definition),revision:saved?.revision??0,schedule});
         const next=reply.datasetWorkflow as unknown as Saved; apply(next,true);setNotice(schedule==="manual"?"Workflow saved.":"Workflow saved; automatic dataset evaluation is scheduled.");
       })}>{busy==="save"?"Saving…":schedule==="manual"?"Save workflow":"Save & schedule"}</button>
      </div>
      <p className="dataset-workflow-note">Notifications, email, and API routes are preview-only in this version. Scheduled evaluations save their latest result without contacting recipients or external services.</p>
      {saved&&<div className="dataset-workflow-history"><span>{saved.last_run_at?`Last scheduled evaluation: ${new Date(saved.last_run_at).toLocaleString()}`:"No scheduled evaluation yet"}{saved.last_error?" · "+saved.last_error:""}</span>
        {saved.next_run_at&&<span>Next: {new Date(saved.next_run_at).toLocaleString()}</span>}
        <button className="button subtle" disabled={Boolean(busy)||dirty} onClick={()=>void perform("refresh",async()=>apply((await request("dataset-load")).datasetWorkflow as unknown as Saved|null,true))}>Refresh saved result</button></div>}
      <article className="dataset-source-card">
        <div><small>INPUT DATASET</small><h3>Project records</h3><p>Collected results from this project, with structured extraction and source metadata where available.</p></div>
        {preview&&<div className="dataset-count"><strong>{preview.inputCount}</strong><span>{preview.analyzedCount} analyzed{preview.truncated?" · preview limited to 2,000":""}</span></div>}
        <button className="button subtle" disabled={definition.stages.length>=12} onClick={()=>append("project")}>Add processing step</button>
      </article>
      {definition.stages.map((s,i)=>{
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
        const inputChoices=choices.length?choices:fields;
        return <section key={s.id} className="dataset-step">
          <div className="dataset-connector"><span aria-hidden="true">↓</span> <span>Receives: <strong>{parent?.name??"Project records"}</strong></span>{result&&<span>{result.inputCount} records</span>}</div>
          <article className="dataset-stage-card" aria-label={s.name}>
            <div className="dataset-stage-heading"><span className="dataset-stage-index">{i+1}</span><div><label><span>PROCESSING STEP</span><input value={s.name} maxLength={100} onChange={e=>update(s.id,{name:e.target.value})}/></label></div>
              <button className="button subtle" disabled={!canDelete} title={canDelete?"Remove step":"Remove its downstream steps first"} onClick={()=>edit({...definition,stages:definition.stages.filter(x=>x.id!==s.id)})}>Remove</button></div>
            <label><span>Input dataset</span><select value={s.input} onChange={e=>update(s.id,{input:e.target.value})}><option value="project">Project records</option>{definition.stages.slice(0,i).map(t=><option key={t.id} value={t.id}>{t.name} — output</option>)}</select></label>
            <fieldset><legend>Rules</legend><label><span>Keep records matching</span><select value={s.rules.match} onChange={e=>update(s.id,{rules:{...s.rules,match:e.target.value as "all"|"any"}})}><option value="all">All rules</option><option value="any">Any rule</option></select></label>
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
            </fieldset>
            <fieldset><legend>Shape the output</legend><p className="dataset-workflow-note">{s.groupBy.length?"Group matching records and calculate the number of records in each group. The next step can filter those counts.":"Keep individual matching records, or aggregate by fields."}</p>
              {s.groupBy.map((g,j)=><div key={j} className="dataset-group-row"><Field label="Group by" id={s.id+"-group-"+j} options={inputChoices} value={g.field} onChange={field=>update(s.id,{groupBy:s.groupBy.map((x,k)=>k===j?{...x,field}:x)})}/><label><span>Output field name</span><input value={g.as} onChange={e=>update(s.id,{groupBy:s.groupBy.map((x,k)=>k===j?{...x,as:e.target.value}:x)})}/></label><button className="button subtle" onClick={()=>update(s.id,{groupBy:s.groupBy.filter((_,k)=>k!==j)})}>Remove</button></div>)}
              <button className="button subtle" disabled={s.groupBy.length>=5} onClick={()=>update(s.id,{groupBy:[...s.groupBy,{field:inputChoices[0]?.[0]??"source",as:"field-"+(s.groupBy.length+1)}]})}>+ Group by field</button>
            </fieldset>
            <div className="dataset-output-card"><div><small>OUTPUT DATASET</small><strong>{result?`${result.outputCount} ${s.groupBy.length?"groups":"records"}`:"Run preview to see results"}</strong>{result&&<span>{result.matchedCount} of {result.inputCount} input records matched</span>}</div>
              <button className="button primary" disabled={definition.stages.length>=12} onClick={()=>append(s.id)}>Continue with this output ↓</button></div>
            <fieldset><legend>Also use these results (preview only)</legend><div className="dataset-output-actions">{(Object.keys(outputLabels) as Output[]).map(action=><label className="checkbox-row" key={action}><input type="checkbox" checked={s.outputs.includes(action)} onChange={e=>update(s.id,{outputs:e.target.checked?[...s.outputs,action]:s.outputs.filter(x=>x!==action)})}/><span>{outputLabels[action]}</span></label>)}</div>
              {definition.stages.some(t=>t.input===s.id)&&<small>Output also flows to: {definition.stages.filter(t=>t.input===s.id).map(t=>t.name).join(", ")}.</small>}
            </fieldset>
            {result?.sample.length? <details><summary>Inspect sample output · {result.sample.length} records</summary><pre className="dataset-sample">{JSON.stringify(result.sample,null,2)}</pre></details>:null}
          </article>
        </section>;
      })}
    </>}
  </div>;
}
