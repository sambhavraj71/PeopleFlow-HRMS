// Transparent requirement matching. This is not a hiring recommendation or a trained model.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const aliases = {
  "javascript":["js","javascript","ecmascript"],"typescript":["ts","typescript"],
  "node.js":["node.js","nodejs","node js"],"nodejs":["node.js","nodejs","node js"],
  "react":["react","react.js","reactjs","react js"],"react.js":["react","react.js","reactjs","react js"],
  "express":["express","express.js","expressjs","express js"],
  "mongodb":["mongodb","mongo db"],"postgresql":["postgresql","postgres","postgre sql"],
  "ci/cd":["ci/cd","ci cd","continuous integration and delivery","continuous integration"],
  "rest api":["rest api","rest apis","restful api","restful apis","restful services"],
  "amazon web services":["amazon web services","aws"],"aws":["amazon web services","aws"],
  "c#":["c#","c sharp"],"c++":["c++","cpp"],".net":[".net","dotnet"]
};
const norm = value => String(value||"").normalize("NFKC").toLowerCase().replace(/[\u2010-\u2015]/g,"-").replace(/\s+/g," ").trim();
const esc = s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
export function normalizedSkills(items) {
  const list=[], seen=new Set();
  for(const raw of items||[]) {
    const term=String(raw).trim().replace(/\s+/g," ");
    const key=norm(term);
    if(term && !seen.has(key)) { list.push(term); seen.add(key); }
  }
  return list;
}
function hasSkill(text,skill) {
  const key=norm(skill), all=aliases[key]||[key];
  return all.some(term=>new RegExp("(?<![a-z0-9+#])"+esc(term)+"(?![a-z0-9+#])","i").test(text));
}
export function matchResume(resume, requiredSkills=[], preferredSkills=[]) {
  const required=normalizedSkills(requiredSkills), preferred=normalizedSkills(preferredSkills).filter(p=>!required.some(r=>norm(r)===norm(p)));
  const text=norm(String(resume||"").replace(/^\s*--\s*\d+ of \d+\s*--\s*$/gm,"")).slice(0,120000);
  const base={version:"skills-v1",requiredSkills:required,preferredSkills:preferred,matchedRequired:[],missingRequired:[],matchedPreferred:[],missingPreferred:[],score:null,checkedAt:new Date()};
  if(!required.length&&!preferred.length) return {...base,status:"criteria_missing"};
  if(text.length<12 || !/[a-z]{2}/i.test(text)) return {...base,status:"manual_review"};
  const mr=required.filter(s=>hasSkill(text,s)), mp=preferred.filter(s=>hasSkill(text,s));
  const rw=required.length ? (preferred.length?80:100):0, pw=preferred.length ? 100-rw:0;
  return {...base,status:"scored",score:Math.round((required.length?mr.length/required.length*rw:0)+(preferred.length?mp.length/preferred.length*pw:0)),
    matchedRequired:mr,missingRequired:required.filter(s=>!mr.includes(s)),matchedPreferred:mp,missingPreferred:preferred.filter(s=>!mp.includes(s))};
}
let active=0;
const worker=fileURLToPath(new URL("./resumeWorker.js",import.meta.url));
export async function extractResume(buffer) {
  if (active>=2) throw Object.assign(new Error("Resume processing is busy. Please retry shortly."),{status:429});
  active++;
  try {
    return await new Promise(resolve=>{
      const child=spawn(process.execPath,["--max-old-space-size=160",worker],{stdio:["pipe","pipe","ignore"],env:{PATH:process.env.PATH||"",SystemRoot:process.env.SystemRoot||"",TEMP:process.env.TEMP||"",TMP:process.env.TMP||""}});
      let output="",done=false;
      const finish=result=>{if(done)return;done=true;clearTimeout(timer);resolve(result);};
      const timer=setTimeout(()=>{child.kill("SIGKILL");finish("");},12000);
      child.stdout.setEncoding("utf8");child.stdout.on("data",chunk=>{output+=chunk;if(output.length>140000){child.kill("SIGKILL");finish("");}});
      child.on("error",()=>finish(""));child.on("close",code=>finish(code===0?output:""));child.stdin.on("error",()=>{});
      child.stdin.end(buffer);
    });
  } finally {active--;}
}
