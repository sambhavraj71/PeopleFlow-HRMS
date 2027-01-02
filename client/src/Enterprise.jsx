import React, { useCallback, useEffect, useState } from "react";
import { Building2, CalendarDays, ClipboardCheck, BriefcaseBusiness, ListChecks, Target, MessageCircle, Settings, RefreshCw } from "lucide-react";
import "./enterprise.css";

export const enterpriseNav = [
  ["Leave & Holidays", CalendarDays], ["Attendance Corrections", ClipboardCheck],
  ["Recruitment", BriefcaseBusiness, true], ["Employee Lifecycle", ListChecks],
  ["Performance", Target], ["Branches", Building2], ["Workspace Settings", Settings, "admin"],
  ["Payroll Settings", Settings, true], ["HR Assistant", MessageCircle]
];
const nameOf = x => x?.name || x?.email || "Employee";
const rupees = v => "₹" + Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const asId = x => x?._id || x?.id || x || "";
const toIso = v => new Date(v).toISOString();
const displayDate = v => v ? new Date(v).toLocaleString("en-IN") : "—";
const yearNow = () => new Intl.DateTimeFormat("en", { timeZone: "Asia/Kolkata", year: "numeric" }).format(new Date());
const options = (items, get = x => x.name) => items.map(x => ({ value: asId(x), label: get(x) }));
const statusOptions = values => values.map(v => ({ value: v, label: v.replaceAll("-", " ") }));
const F = (name,label,type="text",extra={}) => ({ name,label,type,...extra });

function Fields({ fields, initial = {}, submit, label = "Save", busy }) {
  const [values, setValues] = useState(initial);
  function value(f) { return values[f.name] ?? (f.type === "checkbox" ? false : f.default ?? ""); }
  function update(f, v) { setValues(prev => ({ ...prev, [f.name]: v })); }
  function send(e) {
    e.preventDefault();
    const data = Object.fromEntries(fields.map(f => [f.name, f.type === "number" ? (value(f) === "" ? null : Number(value(f))) : value(f)]));
    submit(data);
  }
  return <form className="enterprise-form" onSubmit={send}>
    {fields.map(f => <label key={f.name} className={f.type === "textarea" ? "wide" : ""}>
      <span>{f.label}</span>
      {f.type === "select" ? <select value={value(f)} required={f.required !== false} onChange={e => update(f,e.target.value)}>
        <option value="">Select…</option>{(f.options || []).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select> : f.type === "textarea" ? <textarea rows={3} value={value(f)} maxLength={f.maxLength || 5000} required={f.required !== false} onChange={e => update(f,e.target.value)}/> :
      f.type === "checkbox" ? <input type="checkbox" checked={Boolean(value(f))} onChange={e => update(f,e.target.checked)}/> :
      <input type={f.type} value={value(f)} min={f.min} max={f.max} step={f.step || (f.type === "number" ? "any" : undefined)} maxLength={f.maxLength} required={f.required !== false} onChange={e => update(f,e.target.value)}/>}
    </label>)}
    <button type="submit" className="primary" disabled={busy}>{busy ? "Working…" : label}</button>
  </form>;
}
function Panel({ title, detail, children }) { return <section className="panel enterprise-panel"><h3>{title}</h3>{detail && <p className="muted">{detail}</p>}{children}</section>; }
function Records({ rows, columns, action }) {
  return rows.length ? <div className="table-wrap"><table><thead><tr>{columns.map(c => <th key={c[0]}>{c[0]}</th>)}{action && <th>Actions</th>}</tr></thead><tbody>
    {rows.map(row => <tr key={row._id || row.type || row.date}>{columns.map(([label,get]) => <td key={label}>{get(row)}</td>)}{action && <td>{action(row)}</td>}</tr>)}
  </tbody></table></div> : <p className="enterprise-empty">No records yet.</p>;
}
function Tag({ value }) { return <span className={"status " + (["approved","completed","hired","reviewed","open"].includes(value) ? "good" : ["rejected","closed"].includes(value) ? "bad" : "pending")}>{value}</span>; }

export default function Enterprise({ page, token, baseUrl, user, manager }) {
  const [data, setData] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [year, setYear] = useState(yearNow);
  const [employeeId, setEmployeeId] = useState("");
  const [editing, setEditing] = useState(null);
  const [converting, setConverting] = useState(null);
  const [jobEditing,setJobEditing] = useState(null);
  const [candidateFilter,setCandidateFilter] = useState("");
  const [scoreDetails,setScoreDetails] = useState(null);
  const [question, setQuestion] = useState("");
  const [chat, setChat] = useState([]);
  const request = useCallback(async (path, method="GET", body) => {
    const res = await fetch(baseUrl + path, { method, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(result.message || "Request failed");
    return result;
  }, [baseUrl, token]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const paths = { workspace: "/workspace" };
      if (page === "Leave & Holidays") { paths.holidays = "/holidays?year=" + year; paths.balances = "/leave-balances?year=" + year + (employeeId ? "&employee=" + encodeURIComponent(employeeId) : ""); }
      if (page === "Attendance Corrections") paths.corrections = "/attendance-corrections";
      if (page === "Recruitment") { paths.jobs = "/jobs"; paths.candidates = "/candidates"; paths.branches = "/branches"; }
      if (page === "Employee Lifecycle") paths.lifecycle = "/lifecycle";
      if (page === "Performance") paths.performance = "/performance";
      if (page === "Branches") paths.branches = "/branches";
      if (manager && ["Leave & Holidays","Employee Lifecycle","Performance","Branches","Payroll Settings"].includes(page)) paths.employees = "/employees";
      const entries = await Promise.all(Object.entries(paths).map(async ([key,path]) => [key, await request(path)]));
      setData(Object.fromEntries(entries));
    } catch(e) { setError(e.message); } finally { setLoading(false); }
  }, [page, request, manager, year, employeeId]);
  useEffect(() => { load(); }, [load]);
  async function mutate(path, method, body, success = "Saved") {
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try { const result = await request(path,method,body); setMessage(result.message || success); setEditing(null); setConverting(null); setJobEditing(null); setScoreDetails(null); await load(); }
    catch(e) { setError(e.message); } finally { setBusy(false); }
  }
  const policy = data.workspace?.policy || {};
  const admin = user?.role === "admin";
  const employees = data.employees || [], branches = data.branches || [];
  const employeeField = F("employee","Employee","select",{options:options(employees.filter(e => e.active), e => e.name + " · " + e.email)});
  const branchField = F("branch","Branch (optional)","select",{required:false,options:options(branches.filter(b => b.active), b => b.name + " · " + b.code)});
  const branchFields = [F("name","Branch name"),F("code","Branch code"),F("address","Address","textarea",{required:false}),F("gpsEnabled","Enforce branch GPS","checkbox"),F("latitude","Latitude","number",{required:false,min:-90,max:90}),F("longitude","Longitude","number",{required:false,min:-180,max:180}),F("radius","Geofence radius (m)","number",{default:200,min:10,max:5000}),F("active","Active branch","checkbox",{default:true})];
  const policySave = (changes) => mutate("/workspace","PATCH",{ name: data.workspace.company.name, policy: {...policy,...changes} });
  const policyFields = [
    F("payrollEnabled","Enable configured statutory deductions","checkbox"),
    F("payrollEffectiveMonth","Effective month","month",{required:false}),
    ...[["pfEmployeeRate","Employee PF %"],["pfEmployerRate","Employer PF %"],["pfWageCeiling","PF wage cap (₹; 0 = no cap)"],["esiEmployeeRate","Employee ESI %"],["esiEmployerRate","Employer ESI %"],["esiWageCeiling","ESI eligibility gross ceiling (₹)"]].map(([n,l])=>F(n,l,"number",{min:0})),
    F("payrollNote","Verified policy / source / approval note","textarea",{required:false,maxLength:1000})
  ];
  const button = (label,onClick,cls="small") => <button type="button" className={cls} disabled={busy} onClick={onClick}>{label}</button>;
  const jobFields = [F("title","Job title"),F("department","Department"),branchField,
    F("employmentType","Employment type","select",{options:["Full-time","Part-time","Internship","Contract"].map(v=>({value:v,label:v}))}),
    F("location","Location / remote","text",{required:false}),
    F("description","Job description","textarea"),F("requiredSkills","Required job-related skills (comma or line separated)","textarea",{required:false,maxLength:2400}),
    F("preferredSkills","Preferred job-related skills (comma or line separated)","textarea",{required:false,maxLength:2400}),
    F("published","Publish on public Openings page","checkbox")];
  const splitSkills = v => v.split(/[,\n]/).map(s=>s.trim()).filter(Boolean);
  async function downloadResume(c) {
    setError("");
    try {
      const r=await fetch(baseUrl+"/candidates/"+c._id+"/resume",{headers:{Authorization:"Bearer "+token}});
      if(!r.ok) {const e=await r.json().catch(()=>({}));throw Error(e.message||"Resume download failed");}
      const url=URL.createObjectURL(await r.blob());const a=document.createElement("a");a.href=url;a.download=c.resumeFileName||"resume.pdf";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){setError(e.message);}
  }
  const visibleCandidates=(data.candidates||[]).filter(c=>!candidateFilter||asId(c.job)===candidateFilter);
  function atsStatus(c) {return c.ats?.status==="scored" ? c.ats.score+"/100" : c.ats?.status==="manual_review"?"Manual review":c.ats?.status==="criteria_missing"?"No criteria":"Not scored";}
  const shortEmployee = rows => rows.map(e => ({ value: asId(e), label: e.name }));
  if (loading && !data.workspace) return <Panel title="Loading workspace"><p>Loading…</p>{error && <p role="alert">{error}</p>}</Panel>;
  return <div className="enterprise">
    <div className="enterprise-top"><span className="enterprise-workspace"><Building2 size={16}/>{data.workspace?.company?.name || "Workspace"}</span><button className="secondary" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    {error && <div className="enterprise-error" role="alert">{error}</div>}{message && <div className="notice" role="status">{message}</div>}
    {page === "Leave & Holidays" && <>
      <Panel title="Leave balance" detail="Paid entitlements are tracked by calendar year. Pending requests reserve balance; configured weekends and holidays are excluded.">
        <div className="enterprise-filters"><label>Year <input type="number" min="2000" max="2100" value={year} onChange={e=>setYear(e.target.value)}/></label>
          {manager && <label>Employee <select value={employeeId} onChange={e=>setEmployeeId(e.target.value)}><option value="">My balance</option>{shortEmployee(employees).map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select></label>}
        </div>
        <div className="enterprise-metrics">{(data.balances || []).map(b => <article key={b.type}><span>{b.type}</span><strong>{b.remaining} <small>days left</small></strong><div className="enterprise-meter"><i style={{width: (b.entitlement ? Math.min(100, (b.approved+b.pending)/b.entitlement*100) : 0)+"%"}}/></div><small>{b.approved} used · {b.pending} pending · {b.entitlement} allocated</small></article>)}</div>
      </Panel>
      {manager && <Panel title="Add company holiday"><Fields key={"holiday-"+year+"-"+(data.holidays?.length||0)} fields={[F("name","Holiday name"),F("date","Date","date")]} busy={busy} label="Add holiday" submit={d=>mutate("/holidays","POST",d)}/></Panel>}
      <Panel title="Holiday calendar"><Records rows={data.holidays||[]} columns={[["Date",h=>h.date],["Holiday",h=>h.name]]} action={manager ? h=>button("Remove",()=>mutate("/holidays/"+h._id,"DELETE")) : null}/></Panel>
    </>}
    {page === "Attendance Corrections" && <>
      <Panel title="Request attendance correction" detail="Enter actual local check-in and check-out times. HR approval records the correction; it does not fabricate GPS verification.">
        <Fields key={data.corrections?.length||0} fields={[F("date","Shift date","date"),F("checkIn","Actual check-in","datetime-local"),F("checkOut","Actual check-out","datetime-local"),F("reason","Reason","textarea",{maxLength:500})]} busy={busy} label="Submit correction" submit={d=>mutate("/attendance-corrections","POST",{...d,checkIn:toIso(d.checkIn),checkOut:toIso(d.checkOut)})}/>
      </Panel>
      <Panel title={manager?"Correction requests":"My requests"}><Records rows={data.corrections||[]} columns={[["Employee",x=>nameOf(x.employee)],["Date",x=>x.date],["Check-in",x=>displayDate(x.checkIn)],["Check-out",x=>displayDate(x.checkOut)],["Reason",x=>x.reason],["Status",x=><Tag value={x.status}/>],["Review note",x=>x.reviewNote||"—"]]} action={manager ? x=>x.status==="pending" && asId(x.employee)!==user.id && button("Review",()=>setEditing(x)) : null}/>
        {editing && <div className="enterprise-edit"><h4>Review correction · {editing.date}</h4><Fields key={editing._id} fields={[F("status","Decision","select",{options:statusOptions(["approved","rejected"])}),F("reviewNote","Review note","textarea")]} busy={busy} submit={d=>mutate("/attendance-corrections/"+editing._id,"PATCH",d)}/>{button("Cancel",()=>setEditing(null))}</div>}
      </Panel>
    </>}
    {page === "Recruitment" && manager && <>
      <Panel title={jobEditing?"Edit job opening":"Create job opening"} detail="Published open jobs appear on the public Openings page. Add measurable, role-related skills for consistent resume matching. Do not add personal attributes as criteria.">
        <Fields key={jobEditing?jobEditing._id+":"+jobEditing.updatedAt:"new-"+(data.jobs?.length||0)} initial={jobEditing?{...jobEditing,branch:asId(jobEditing.branch),requiredSkills:(jobEditing.requiredSkills||[]).join(", "),preferredSkills:(jobEditing.preferredSkills||[]).join(", ")}:{published:true,employmentType:"Full-time"}} fields={jobFields}
          busy={busy} label={jobEditing?"Update opening":"Create opening"} submit={d=>mutate(jobEditing?"/jobs/"+jobEditing._id:"/jobs",jobEditing?"PATCH":"POST",{...d,branch:d.branch||null,requiredSkills:splitSkills(d.requiredSkills),preferredSkills:splitSkills(d.preferredSkills)})}/>
        {jobEditing&&button("Cancel edit",()=>setJobEditing(null))}
      </Panel>
      <Panel title="Job openings" detail="Only published, open jobs are publicly visible. Closing or unpublishing removes the opening from public applications.">
        <Records rows={data.jobs||[]} columns={[["Title",x=>x.title],["Department",x=>x.department],["Branch",x=>x.branch?.name||"All"],["Required skills",x=>(x.requiredSkills||[]).join(", ")||"—"],["Visibility",x=>x.published&&x.status==="open"?"Public":"Internal"],["Status",x=><Tag value={x.status}/>]]}
          action={x=><div className="actions">{button("Edit",()=>setJobEditing(x))}{button(x.status==="open"?"Close":"Reopen",()=>mutate("/jobs/"+x._id,"PATCH",{status:x.status==="open"?"closed":"open"}))}{x.published&&x.status==="open"&&<a className="small" href={"#openings/"+x._id} target="_blank" rel="noreferrer">View public</a>}</div>}/>
      </Panel>
      <Panel title="Add candidate"><Fields key={data.candidates?.length||0} fields={[F("job","Opening","select",{options:options((data.jobs||[]).filter(x=>x.status==="open"),x=>x.title)}),F("name","Candidate name"),F("email","Email","email"),F("phone","Phone","tel",{required:false}),F("notes","Notes","textarea",{required:false})]} busy={busy} label="Add candidate" submit={d=>mutate("/candidates","POST",d)}/></Panel>
      <Panel title="Candidate pipeline" detail="ATS score shows explicit job-skill evidence in the submitted PDF only. It is not an assessment of a person's suitability; review every application manually.">
        <label className="candidate-filter">Filter by opening<select value={candidateFilter} onChange={e=>{setCandidateFilter(e.target.value);setScoreDetails(null);}}><option value="">All openings</option>{(data.jobs||[]).map(x=><option key={x._id} value={x._id}>{x.title}</option>)}</select></label>
        <div className="pipeline">{["applied","screening","interview","offer","hired","rejected"].map(s=><article key={s}><span>{s}</span><strong>{visibleCandidates.filter(c=>c.status===s).length}</strong></article>)}</div>
        <Records rows={visibleCandidates} columns={[["Candidate",x=>x.name],["Email",x=>x.email],["Opening",x=>x.job?.title],["Source",x=>x.source==="public"?"Public application":"HR-added"],["Stage",x=><Tag value={x.status}/>],["ATS match",x=><div className="ats-cell"><strong>{atsStatus(x)}</strong>{x.ats?.status==="scored"&&<div className="enterprise-meter"><i style={{width:x.ats.score+"%"}}/></div>}{x.ats&&button("Details",()=>setScoreDetails(x))}</div>],["Resume",x=>x.resumeFileName?button("Download PDF",()=>downloadResume(x)):"—"],["Interview",x=>displayDate(x.interviewAt)]]}
          action={x=><div className="actions">{!x.convertedEmployee&&button("Update",()=>setEditing(x))}{x.resumeFileName&&button("Recheck match",()=>mutate("/candidates/"+x._id+"/recheck","POST",{}))}{x.status==="hired"&&!x.convertedEmployee&&button("Create employee",()=>setConverting(x))}{!x.convertedEmployee&&button("Delete",()=>{if(window.confirm("Delete application and its stored resume?"))mutate("/candidates/"+x._id,"DELETE");})}{x.convertedEmployee&&<Tag value="completed"/>}</div>}/>
        {scoreDetails&&<div className="enterprise-edit ats-details"><div className="enterprise-card-head"><h4>Resume match · {scoreDetails.name}</h4>{button("Close",()=>setScoreDetails(null))}</div>
          <p className="ats-score">{atsStatus(scoreDetails)}</p>
          {scoreDetails.ats?.status==="scored"?<>
            <p>Required skills carry 80% when preferred skills are specified, otherwise 100%. Preferred skills carry the remaining 20%. The score is not a hiring decision.</p>
            {[["Matched required",scoreDetails.ats.matchedRequired],["Not found in resume",scoreDetails.ats.missingRequired],["Matched preferred",scoreDetails.ats.matchedPreferred],["Preferred not found",scoreDetails.ats.missingPreferred]].map(([label,items])=><div key={label}><strong>{label}</strong><div className="ats-skills">{items?.length?items.map(s=><span key={s}>{s}</span>):<span>None</span>}</div></div>)}
          </>:<p>{scoreDetails.ats?.status==="manual_review"?"PDF text could not be read reliably. Review the original resume manually.":"Set clear job criteria and recheck the uploaded resume."}</p>}
          <small className="muted">Checked {displayDate(scoreDetails.ats?.checkedAt)} · {scoreDetails.ats?.version||"skills-v1"}</small>
        </div>}
        {editing && <div className="enterprise-edit"><h4>Update {editing.name}</h4><Fields key={editing._id} initial={{status:editing.status,notes:editing.notes||"",interviewAt:editing.interviewAt?new Date(new Date(editing.interviewAt).getTime()-new Date(editing.interviewAt).getTimezoneOffset()*60000).toISOString().slice(0,16):""}} fields={[F("status","Stage","select",{options:statusOptions(["applied","screening","interview","offer","hired","rejected"])}),F("notes","Notes","textarea",{required:false}),F("interviewAt","Interview time","datetime-local",{required:false})]} busy={busy} submit={d=>mutate("/candidates/"+editing._id,"PATCH",{...d,interviewAt:d.interviewAt?toIso(d.interviewAt):null})}/>{button("Cancel",()=>setEditing(null))}</div>}
        {converting && <div className="enterprise-edit"><h4>Create employee account · {converting.name}</h4><Fields key={converting._id} fields={[F("designation","Designation"),F("baseSalary","Monthly base salary (₹)","number",{min:0}),F("password","Initial password (12+ characters)","password",{maxLength:72})]} busy={busy} label="Create employee" submit={d=>mutate("/candidates/"+converting._id+"/convert","POST",d)}/>{button("Cancel",()=>setConverting(null))}</div>}
      </Panel>
    </>}
    {page === "Employee Lifecycle" && <>
      {manager && <Panel title="Create employee checklist" detail="Onboarding and offboarding tasks can be completed by the assigned employee or HR. Completing an offboarding checklist deactivates the account.">
        <Fields key={data.lifecycle?.length||0} fields={[employeeField,F("type","Workflow","select",{options:statusOptions(["onboarding","offboarding"])}),F("dueDate","Due date","date"),F("tasks","Tasks (one per line)","textarea")]} busy={busy} label="Create checklist" submit={d=>mutate("/lifecycle","POST",{...d,tasks:d.tasks.split("\n").map(t=>t.trim()).filter(Boolean)})}/>
      </Panel>}
      <Panel title="Checklists">{!(data.lifecycle||[]).length && <p className="enterprise-empty">No workflows yet.</p>}{(data.lifecycle||[]).map(l=><article className="lifecycle-card" key={l._id}><div className="enterprise-card-head"><div><strong>{nameOf(l.employee)} · {l.type}</strong><p className="muted">Due {l.dueDate}</p></div><Tag value={l.status}/></div>
        <div className="enterprise-meter"><i style={{width:(l.tasks.length?l.tasks.filter(t=>t.done).length/l.tasks.length*100:0)+"%"}}/></div>
        {l.tasks.map(t=><label className="task" key={t._id}><input type="checkbox" checked={t.done} disabled={busy||l.status!=="active"} onChange={e=>mutate("/lifecycle/"+l._id+"/task","PATCH",{task:t._id,done:e.target.checked})}/>{t.title}</label>)}
        {manager && l.status==="active" && l.tasks.every(t=>t.done) && button(l.type==="offboarding"?"Complete & deactivate account":"Complete workflow",()=>{if(l.type!=="offboarding"||window.confirm("Deactivate this employee account?"))mutate("/lifecycle/"+l._id+"/complete","PATCH",{});},"primary")}</article>)}</Panel>
    </>}
    {page === "Performance" && <>
      {manager && <Panel title="Assign performance goal"><Fields key={data.performance?.length||0} fields={[employeeField,F("period","Review period (e.g. 2027 Q1)"),F("goal","Goal","textarea"),F("metric","KPI / metric"),F("target","Target")]} busy={busy} label="Assign goal" submit={d=>mutate("/performance","POST",d)}/></Panel>}
      <Panel title="Goals and reviews">{!(data.performance||[]).length && <p className="enterprise-empty">No goals assigned.</p>}{(data.performance||[]).map(p=><article className="lifecycle-card" key={p._id}><div className="enterprise-card-head"><div><strong>{p.goal}</strong><p className="muted">{nameOf(p.employee)} · {p.period} · {p.metric}: {p.target}</p></div><Tag value={p.status}/></div>
      <div className="enterprise-meter"><i style={{width:p.progress+"%"}}/></div><p>{p.progress}% complete</p>
      {p.selfComment && <p>Self-review: {p.selfComment}</p>}{p.rating && <p>Rating: {p.rating}/5 · {p.managerComment}</p>}
      {p.status==="open"&&asId(p.employee)===user.id && <Fields key={p._id+":"+p.updatedAt} initial={{progress:p.progress,selfComment:p.selfComment||"",submit:false}} fields={[F("progress","Progress (%)","number",{min:0,max:100,step:1}),F("selfComment","Self review","textarea",{required:false}),F("submit","Submit for final review","checkbox")]} busy={busy} submit={d=>mutate("/performance/"+p._id+"/progress","PATCH",d)}/>}
      {manager && p.status==="submitted"&&asId(p.employee)!==user.id && <Fields fields={[F("rating","Rating (1–5)","number",{min:1,max:5,step:1}),F("managerComment","Manager review","textarea")]} busy={busy} label="Finalize review" submit={d=>mutate("/performance/"+p._id+"/review","PATCH",d)}/>}</article>)}</Panel>
    </>}
    {page === "Branches" && <>
      {manager && <Panel title={editing?"Edit branch":"Add branch"} detail="Configure each office independently. GPS is enforced only when enabled for the assigned branch.">
        <Fields key={editing?editing._id:(branches.length+"-new")} initial={editing||{active:true,radius:200}} fields={branchFields} busy={busy} submit={d=>mutate(editing?"/branches/"+editing._id:"/branches",editing?"PATCH":"POST",d)}/>{editing&&button("Cancel",()=>setEditing(null))}
      </Panel>}
      <Panel title="Company branches"><Records rows={branches} columns={[["Code",b=>b.code],["Name",b=>b.name],["Address",b=>b.address],["Status",b=><Tag value={b.active?"open":"closed"}/>],...(manager?[["Geofence",b=>b.gpsEnabled?b.radius+" m":"Disabled"]]:[])]} action={manager?b=>button("Edit",()=>setEditing(b)):null}/></Panel>
      {manager&&<Panel title="Assign employees to branches"><Fields fields={[employeeField,branchField]} busy={busy} label="Assign / clear branch" submit={d=>mutate("/employees/"+d.employee+"/branch","PATCH",{branch:d.branch||null})}/><Records rows={employees} columns={[["Employee",e=>e.name],["Branch",e=>branches.find(b=>b._id===asId(e.branch))?.name||"Unassigned"]]}/></Panel>}
    </>}
    {page === "Workspace Settings" && admin && <Panel title="Company settings" detail="This workspace is isolated from other companies. Company creation is performed by the deployment administrator using the provisioning command.">
      {data.workspace && <Fields key={JSON.stringify(policy)+data.workspace.company.name} initial={{...policy,name:data.workspace.company.name,weekends:(policy.weekends||[]).join(",")}} fields={[F("name","Company name"),F("annual","Annual leave days","number",{min:0,max:365,step:1}),F("sick","Sick leave days","number",{min:0,max:365,step:1}),F("casual","Casual leave days","number",{min:0,max:365,step:1}),F("weekends","Weekend day numbers (0 Sun, 6 Sat)","text",{required:false}),F("hrPolicy","HR policy for helpdesk","textarea",{maxLength:10000})]} busy={busy} submit={d=>{const {name,weekends,...rest}=d;mutate("/workspace","PATCH",{name,policy:{...policy,...rest,weekends:weekends.trim()?weekends.split(",").map(Number):[]}})}}/>}
    </Panel>}
    {page === "Payroll Settings" && manager && <>
      <Panel title="Statutory payroll policy" detail="Enter verified employer-specific rates and eligibility rules. Zero values and disabled deductions are intentional defaults. This is a configurable payroll calculation aid, not a statutory filing or automatic tax-return engine.">
        {admin && data.workspace ? <Fields key={JSON.stringify(policy)} initial={policy} fields={policyFields} busy={busy} submit={policySave}/> : <p>{policy.payrollEnabled?"Enabled":"Disabled"} · Only Admin can change policy.</p>}
        <div className="enterprise-warning">HR must review PF/ESI eligibility, contribution-period rules, TDS and professional tax before approving payroll. Employer contributions do not reduce employee net pay.</div>
      </Panel>
      <Panel title="Employee statutory profile" detail="TDS is a verified monthly withholding amount maintained by HR; it is not inferred automatically.">
        <Records rows={employees} columns={[["Employee",e=>e.name],["PF",e=>e.taxProfile?.pfEnabled===false?"No":"Yes"],["ESI",e=>e.taxProfile?.esiEnabled===false?"No":"Yes"],["TDS / month",e=>rupees(e.taxProfile?.tdsMonthly)],["Professional tax",e=>rupees(e.taxProfile?.professionalTax)]]} action={e=>button("Edit profile",()=>setEditing(e))}/>
        {editing&&<div className="enterprise-edit"><h4>{editing.name}</h4><Fields key={editing.id} initial={{pfEnabled:true,esiEnabled:true,tdsMonthly:0,professionalTax:0,...editing.taxProfile}} fields={[F("pfEnabled","PF applicable","checkbox"),F("esiEnabled","ESI applicable","checkbox"),F("tdsMonthly","TDS per month (₹)","number",{min:0}),F("professionalTax","Professional tax per month (₹)","number",{min:0})]} busy={busy} submit={d=>mutate("/employees/"+asId(editing)+"/tax-profile","PATCH",d)}/>{button("Cancel",()=>setEditing(null))}</div>}
      </Panel>
    </>}
    {page === "HR Assistant" && <Panel title="HR helpdesk assistant" detail="Ask about leave, attendance, payroll, goals and company policy. Do not enter PAN, Aadhaar, medical details or other confidential information. If an external AI provider is configured, your question and the general policy may be sent to it.">
      <div className="assistant-suggestions">{["What is my leave balance?","How do I correct attendance?","Where can I download my payslip?","How do I submit a goal review?"].map(q=><button className="secondary" key={q} onClick={()=>setQuestion(q)}>{q}</button>)}</div>
      <div className="assistant-chat" aria-live="polite">{!chat.length&&<p className="muted">Ask a question to get started.</p>}{chat.map((m,i)=><article key={i} className={m.role==="you"?"assistant-user":"assistant-answer"}><small>{m.role==="you"?"You":m.mode}</small><p>{m.text}</p></article>)}</div>
      <form className="assistant-input" onSubmit={async e=>{e.preventDefault();const q=question.trim();if(!q||busy)return;setQuestion("");setBusy(true);setChat(c=>[...c,{role:"you",text:q}]);setError("");try{const r=await request("/assistant","POST",{question:q});setChat(c=>[...c,{role:"assistant",text:r.answer,mode:r.mode}]);}catch(e){setError(e.message);}finally{setBusy(false);}}}><input aria-label="Ask HR assistant" value={question} maxLength={1000} onChange={e=>setQuestion(e.target.value)} placeholder="Ask an HR question…" required/><button className="primary" disabled={busy}>{busy?"Thinking…":"Send"}</button></form>
    </Panel>}
  </div>;
}
