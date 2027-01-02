import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowLeft, BriefcaseBusiness, Building2, CalendarClock, CheckCircle2, ChevronRight, ClipboardCheck, FileCheck2, FileText, Fingerprint, Github, Globe2, LockKeyhole, MapPin, Search, ShieldCheck, Users, Wallet, Workflow } from "lucide-react";
import "./public-careers.css";

const author = import.meta.env.VITE_PROJECT_AUTHOR || "sambhavraj71";
const source = "https://github.com/sambhavraj71/PeopleFlow-HRMS";
const features=[
  [Users,"People operations","Employee records, shifts, onboarding and offboarding."],
  [CalendarClock,"Attendance & leave","GPS check-in, corrections, leave balances and holidays."],
  [Wallet,"Payroll","Configured statutory deductions, approval and PDF payslips."],
  [FileCheck2,"Secure documents","Encrypted employee files and reviewed uploads."],
  [BriefcaseBusiness,"Recruitment","Public job openings, resume matching and hiring stages."],
  [Workflow,"Performance & insights","Goals, reviews, analytics and assistance."]
];
function Brand(){return <a className="public-brand" href="#about"><span className="public-mark">P</span><span>PeopleFlow<span className="public-product"> HRMS</span></span></a>;}
function Footer(){return <footer className="public-footer"><Brand/><p>Built by <a href={source} target="_blank" rel="noreferrer">{author}</a> · Human resource management system</p><a href={source} target="_blank" rel="noreferrer"><Github size={17}/> Source code</a></footer>;}
function SkillList({skills}){return <div className="skill-list">{(skills||[]).map(s=><span key={s}>{s}</span>)}</div>;}
function Overview(){return <>
  <section className="public-hero">
    <div className="public-hero-copy"><p className="public-kicker">Human resource management, connected</p><h1>Better people operations.<br/><span>One workspace.</span></h1>
      <p>PeopleFlow is a full-stack HRMS that helps companies manage employees, attendance, payroll, recruitment and the employee journey from one secure platform.</p>
      <div className="public-actions"><a className="public-primary" href="#openings">Explore job openings <ArrowRight size={19}/></a><a className="public-outline" href="#login">Sign in to workspace</a></div>
      <div className="public-trust"><ShieldCheck size={17}/> Role-based access <span>·</span><Building2 size={17}/> Multi-company workspaces</div>
    </div>
    <div className="public-preview" aria-label="PeopleFlow workflow overview">
      <div className="preview-top"><span className="public-mark small-mark">P</span><div><strong>PeopleFlow workspace</strong><small>How the platform works</small></div><span className="preview-lock"><LockKeyhole size={15}/> Secure</span></div>
      <div className="preview-main"><span className="preview-eyebrow">EMPLOYEE JOURNEY</span><h2>From hiring to everyday HR</h2>
        {[[BriefcaseBusiness,"Discover & apply","Public careers"],[ClipboardCheck,"Review & onboard","Recruitment + lifecycle"],[CalendarClock,"Work & manage","Attendance, leaves + shifts"],[Wallet,"Pay & improve","Payroll + performance"]].map(([Icon,title,hint],i)=><div className="preview-step" key={title}><div className="preview-icon"><Icon size={21}/></div><div><strong>{title}</strong><small>{hint}</small></div><ChevronRight size={17}/></div>)}
      </div>
      <div className="preview-bottom"><ShieldCheck size={17}/> Company-level data isolation</div>
    </div>
  </section>
  <section className="public-section"><div className="public-section-heading"><h2>What is an HRMS?</h2><p>A Human Resource Management System brings daily HR operations, employee records and workforce processes together in one place.</p></div><div className="public-feature-grid">{features.map(([Icon,title,desc])=><article className="public-feature" key={title}><div className="feature-icon"><Icon size={22}/></div><h3>{title}</h3><p>{desc}</p></article>)}</div></section>
  <section className="public-about"><div><p className="public-kicker">About the project</p><h2>Developed by {author}</h2><p>A MERN-stack project built with React, Node.js, Express and MongoDB. PeopleFlow connects practical HR workflows with a role-based system for company administrators, HR teams and employees.</p><a className="public-text-link" href={source} target="_blank" rel="noreferrer"><Github size={19}/> View project on GitHub <ArrowRight size={16}/></a></div><div className="public-about-roles">{[[ShieldCheck,"Admin","Configure company and payroll policies."],[Users,"HR","Recruit, review and manage operations."],[Fingerprint,"Employee","Use personal HR self-service."]].map(([Icon,name,desc])=><div key={name}><Icon size={20}/><span><strong>{name}</strong><small>{desc}</small></span></div>)}</div></section>
</>;}
function ApplyForm({job,baseUrl,onClose}){
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState("");
  const [file,setFile]=useState(null);
  async function apply(e){
    e.preventDefault();if(busy)return;setError("");
    if(!file || file.size>5*1024*1024 || !file.name.toLowerCase().endsWith(".pdf")) {setError("Choose a PDF resume of 5 MB or less.");return;}
    const data=new FormData(e.currentTarget);
    setBusy(true);
    try{
      const response=await fetch(baseUrl+"/public/openings/"+job._id+"/apply",{method:"POST",body:data});
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.message||"Application could not be submitted.");
      setSuccess(result.message||"Application received.");
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  if(success)return <section className="public-apply public-success" role="status"><CheckCircle2 size={43}/><h2>Application submitted</h2><p>{success}</p><button className="public-primary" onClick={onClose}>Browse other openings <ArrowRight size={17}/></button></section>;
  return <section className="public-apply">
    <h2>Apply for this role</h2><p className="public-job-company">{job.title} · {job.companyName}</p>
    <form onSubmit={apply} className="public-form">
      <label>Full name<input name="name" maxLength={100} autoComplete="name" required placeholder="Your name"/></label>
      <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required placeholder="you@example.com"/></label>
      <label>Phone <small>(optional)</small><input name="phone" type="tel" autoComplete="tel" maxLength={35} placeholder="Contact number"/></label>
      <label className="public-file-label"><FileText size={21}/><span><strong>Resume (PDF)</strong><small>Maximum 5 MB · text-based PDF recommended</small></span><input name="resume" type="file" accept=".pdf,application/pdf" required onChange={e=>setFile(e.target.files?.[0]||null)}/>{file&&<small className="selected-filename">{file.name}</small>}</label>
      <div className="public-privacy"><ShieldCheck size={19}/><p>Your resume is stored privately and shared with the hiring team for this opening. A skills-match score helps reviewers compare stated job requirements; it does not decide whether you are hired. Avoid including unnecessary sensitive information.</p></div>
      <label className="public-consent"><input name="consent" type="checkbox" value="true" required/><span>I agree to share my application and resume with the hiring company for recruitment and skills matching.</span></label>
      {error&&<p role="alert" className="public-error">{error}</p>}
      <button type="submit" className="public-primary" disabled={busy}>{busy?"Submitting securely…":"Submit application"} <ArrowRight size={18}/></button>
    </form>
  </section>;
}
function Openings({baseUrl,jobId}){
  const [jobs,setJobs]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[query,setQuery]=useState(""),[company,setCompany]=useState(""),[selected,setSelected]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setError("");
    Promise.all([fetch(baseUrl+"/public/openings",{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error("Openings could not be loaded.");return r.json();}),jobId?fetch(baseUrl+"/public/openings/"+encodeURIComponent(jobId),{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error("This opening is no longer available.");return r.json();}):Promise.resolve(null)])
      .then(([list,job])=>{setJobs(list);setSelected(job);}).catch(e=>{if(e.name!=="AbortError")setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[baseUrl,jobId]);
  const companies=useMemo(()=>[...new Set(jobs.map(j=>j.companyName))].sort(),[jobs]);
  const visible=useMemo(()=>jobs.filter(j=>(!company||j.companyName===company)&&[j.title,j.department,j.companyName,j.location,...(j.requiredSkills||[])].join(" ").toLowerCase().includes(query.toLowerCase().trim())),[jobs,company,query]);
  if(jobId)return <main className="public-section public-jobs">
    <a className="public-text-link" href="#openings"><ArrowLeft size={17}/> All openings</a>
    {loading?<p role="status">Loading opening…</p>:error?<p className="public-error" role="alert">{error}</p>:selected?<div className="public-job-detail">
      <article className="public-job-description"><p className="public-kicker">{selected.companyName}</p><h1>{selected.title}</h1><div className="public-meta"><span><BriefcaseBusiness size={16}/>{selected.employmentType}</span><span><Building2 size={16}/>{selected.department}</span>{selected.location&&<span><MapPin size={16}/>{selected.location}</span>}</div><hr/><h2>About the role</h2><p className="job-description-text">{selected.description}</p><h2>Required skills</h2><SkillList skills={selected.requiredSkills}/>{selected.preferredSkills?.length>0&&<><h2>Preferred skills</h2><SkillList skills={selected.preferredSkills}/></>}</article>
      <ApplyForm key={selected._id} job={selected} baseUrl={baseUrl} onClose={()=>{window.location.hash="openings";}}/>
    </div>:null}
  </main>;
  return <main className="public-section public-jobs"><div className="public-openings-hero"><p className="public-kicker">Careers</p><h1>Find your next opportunity.</h1><p>Explore active openings from companies using PeopleFlow. Apply directly — no account required.</p></div>
    <div className="public-search"><label><Search size={20}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search title, skill or department" aria-label="Search openings"/></label><select aria-label="Filter by company" value={company} onChange={e=>setCompany(e.target.value)}><option value="">All companies</option>{companies.map(c=><option key={c}>{c}</option>)}</select></div>
    {loading?<p className="public-empty" role="status">Loading openings…</p>:error?<p role="alert" className="public-error">{error}</p>:<><p className="public-count">{visible.length} {visible.length===1?"opening":"openings"}</p>{visible.length===0?<div className="public-empty"><BriefcaseBusiness size={35}/><h2>No openings found</h2><p>Check back later or change your search.</p></div>:<div className="public-job-grid">{visible.map(job=><article className="public-job-card" key={job._id}><div className="public-job-top"><div className="feature-icon"><BriefcaseBusiness size={23}/></div><span>{job.employmentType}</span></div><h2>{job.title}</h2><p className="public-job-company">{job.companyName} · {job.department}</p>{job.location&&<p className="public-job-location"><MapPin size={16}/>{job.location}</p>}<p className="public-job-excerpt">{job.description}</p><SkillList skills={(job.requiredSkills||[]).slice(0,5)}/><a className="public-text-link" href={"#openings/"+job._id}>View role & apply <ArrowRight size={17}/></a></article>)}</div>}</>}
  </main>;
}
export default function PublicCareers({view,jobId,baseUrl,signedIn}) {
  return <div className="public-site"><header className="public-header"><Brand/><nav aria-label="Public navigation"><a className={view==="about"?"active":""} href="#about">Overview</a><a className={view==="openings"?"active":""} href="#openings">Openings</a><a className="public-signin" href="#login">{signedIn?"Back to workspace":"Sign in"} <ArrowRight size={16}/></a></nav></header>
    {view==="about"?<main><Overview/></main>:<Openings baseUrl={baseUrl} jobId={jobId}/>}
    <Footer/>
  </div>;
}
