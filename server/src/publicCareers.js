import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { Company, Job, Candidate, Branch } from "./enterpriseModels.js";
import { inCompany } from "./tenant.js";
import { storeFile, removeFile, checkUploadConfigured, MAX_FILE_BYTES } from "./fileStorage.js";
import { extractResume, matchResume } from "./ats.js";

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res)).catch(next);
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:MAX_FILE_BYTES,files:1,fields:5,parts:6,fieldSize:2048},fileFilter:(req,file,cb)=>cb(file.mimetype==="application/pdf"?null:Object.assign(new Error("Please upload a PDF resume."),{status:400}),file.mimetype==="application/pdf")});
const schema=z.object({name:z.string().trim().min(2).max(100),email:z.string().trim().email().max(254),phone:z.string().trim().max(35).optional(),consent:z.literal("true")});
const id=value=>{if(!mongoose.isValidObjectId(value))fail(404,"Opening not found");return new mongoose.Types.ObjectId(value);};

// This intentional, public-only query is independent of private company context.
// No non-public fields, user data, candidate data or company policy are returned.
async function publicJobs(jobId) {
  return Job.collection.aggregate([
    {$match:{status:"open",published:true,...(jobId?{_id:jobId}:{})}},
    {$lookup:{from:Company.collection.name,localField:"company",foreignField:"_id",as:"employer"}},
    {$unwind:"$employer"},{$match:{"employer.active":true}},
    {$lookup:{from:Branch.collection.name,let:{branch:"$branch",company:"$company"},pipeline:[{$match:{$expr:{$and:[{$eq:["$_id","$$branch"]},{$eq:["$company","$$company"]},{$eq:["$active",true]}]}}},{$project:{name:1}}],as:"office"}},
    {$match:{$or:[{branch:null},{"office.0":{$exists:true}}]}},
    {$sort:{createdAt:-1}},{$limit:jobId?1:200},
    {$project:{_id:1,company:1,companyName:"$employer.name",title:1,department:1,description:1,requiredSkills:1,preferredSkills:1,employmentType:1,location:1,branchName:{$arrayElemAt:["$office.name",0]},createdAt:1}}
  ]).toArray();
}
function publicView(job) {
  const {_id,companyName,title,department,description,requiredSkills,preferredSkills,employmentType,location,branchName,createdAt}=job;
  return {_id,companyName,title,department,description,requiredSkills:requiredSkills||[],preferredSkills:preferredSkills||[],employmentType:employmentType||"Full-time",location:location||branchName||"",createdAt};
}
export function publicCareers() {
  const r=express.Router();
  r.use(rateLimit({windowMs:60000,limit:100,standardHeaders:"draft-7",legacyHeaders:false}));
  r.get("/openings",wrap(async(req,res)=>res.json((await publicJobs()).map(publicView))));
  r.get("/openings/:id",wrap(async(req,res)=>{
    const [job]=await publicJobs(id(req.params.id));if(!job)fail(404,"Opening not found");res.json(publicView(job));
  }));
  r.post("/openings/:id/apply",rateLimit({windowMs:15*60000,limit:12,standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Too many applications. Please try again later."}}), (req,res,next)=>Promise.resolve().then(async()=>{
    const [job]=await publicJobs(id(req.params.id)); if(!job)fail(404,"Opening is no longer available");
    checkUploadConfigured(); req.publicJob=job; next();
  }).catch(next),upload.single("resume"),wrap(async(req,res)=>{
    const result=schema.safeParse(req.body);
    if(!result.success)fail(400,"Enter a valid name, email, phone (optional) and consent to sharing your application.");
    const d=result.data, email=d.email.toLowerCase();
    if(!req.file||req.file.buffer.subarray(0,5).toString()!=="%PDF-")fail(400,"Upload a valid PDF resume (maximum 5 MB).");
    const verified=req.publicJob;
    await inCompany(verified.company,async()=>{
      const job=await Job.findOne({_id:verified._id,status:"open",published:true});
      if(!job||!(await Company.exists({_id:verified.company,active:true})))fail(404,"Opening is no longer available");
      // Generic duplicate response avoids exposing somebody else's application.
      if(await Candidate.exists({job:job._id,email}))fail(409,"An application cannot be submitted for this email and opening. Contact the hiring team if needed.");
      const text=await extractResume(req.file.buffer);
      const ats=matchResume(text,job.requiredSkills,job.preferredSkills);
      const key=await storeFile(req.file.buffer,verified.company,"resumes");
      try {
        if(!(await Job.exists({_id:job._id,status:"open",published:true})))fail(409,"Opening closed while applying");
        await Candidate.create({job:job._id,name:d.name,email,phone:d.phone||"",source:"public",consentAt:new Date(),resumeStorageKey:key,resumeFileName:req.file.originalname.replace(/[^\p{L}\p{N} ._()-]/gu,"_").slice(0,180),resumeSize:req.file.size,ats});
      } catch(e){await removeFile(key).catch(()=>console.error("Resume upload cleanup failed"));if(e.code===11000)fail(409,"An application cannot be submitted for this email and opening. Contact the hiring team if needed.");throw e;}
      res.status(201).json({message:"Application received. The hiring team will review your resume.",status:"submitted"});
    });
  }));
  return r;
}
