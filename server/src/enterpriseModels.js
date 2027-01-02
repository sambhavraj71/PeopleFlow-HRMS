import mongoose from "mongoose";
import { tenantSchema } from "./tenant.js";
const { Schema, model } = mongoose;
const ref = (name, required = true) => ({ type: Schema.Types.ObjectId, ref: name, required });
const make = (name, fields, indexes = []) => {
  const schema = new Schema(fields, { timestamps: true });
  schema.plugin(tenantSchema);
  indexes.forEach(([index, options]) => schema.index(index, options));
  return model(name, schema);
};
export const Company = model("Company", new Schema({
  name: { type: String, required: true }, slug: { type: String, unique: true, required: true },
  policy: { type: Schema.Types.Mixed, default: {} }, active: { type: Boolean, default: true }
}, { timestamps: true }));
export const Branch = make("Branch", {
  name: { type: String, required: true }, code: { type: String, required: true }, address: String,
  latitude: Number, longitude: Number, radius: Number, gpsEnabled: Boolean, active: { type: Boolean, default: true }
}, [[{ company: 1, code: 1 }, { unique: true }]]);
export const Holiday = make("Holiday", { date: { type: String, required: true }, name: { type: String, required: true } }, [[{ company: 1, date: 1 }, { unique: true }]]);
export const AttendanceCorrection = make("AttendanceCorrection", {
  employee: ref("User"), date: String, checkIn: Date, checkOut: Date, reason: String,
  status: { type: String, enum: ["pending", "processing", "approved", "rejected"], default: "pending" },
  reviewedBy: ref("User", false), reviewedAt: Date, reviewNote: String
}, [[{ company: 1, employee: 1, date: 1, status: 1 }, { unique: true, partialFilterExpression: { status: "pending" } }]]);
export const Job = make("Job", {
  title: String, department: String, branch: ref("Branch", false), description: String,
  requiredSkills: {type:[String],default:[]}, preferredSkills: {type:[String],default:[]},
  employmentType: {type:String,enum:["Full-time","Part-time","Internship","Contract"],default:"Full-time"},
  location: {type:String,default:""}, published: {type:Boolean,default:false,index:true},
  status: { type: String, enum: ["open", "closed"], default: "open" }
});
export const Candidate = make("Candidate", {
  job: ref("Job"), name: String, email: String, phone: String, notes: String,
  source: {type:String,enum:["manual","public"],default:"manual"}, consentAt: Date,
  resumeStorageKey: {type:String,select:false}, resumeFileName:String, resumeSize:Number,
  ats: {type:Schema.Types.Mixed,default:null},
  convertedEmployee: ref("User", false), interviewAt: Date, status: { type: String, enum: ["applied", "screening", "interview", "offer", "hired", "rejected"], default: "applied" }
}, [[{ company: 1, job: 1, email: 1 }, { unique: true }]]);
export const Lifecycle = make("Lifecycle", {
  employee: ref("User"), type: { type: String, enum: ["onboarding", "offboarding"] },
  dueDate: String, tasks: [{ title: String, done: { type: Boolean, default: false } }],
  status: { type: String, enum: ["active", "completed"], default: "active" }, completedAt: Date, createdBy: ref("User")
}, [[{ company: 1, employee: 1, type: 1, status: 1 }, { unique: true, partialFilterExpression: { status: "active" } }]]);
export const Performance = make("Performance", {
  employee: ref("User"), period: String, goal: String, metric: String, target: String,
  progress: { type: Number, default: 0 }, selfComment: String, managerComment: String,
  rating: Number, status: { type: String, enum: ["open", "submitted", "reviewed"], default: "open" }, reviewedBy: ref("User", false), reviewedAt: Date
});
