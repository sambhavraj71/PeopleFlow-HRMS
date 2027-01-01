import { Company, Holiday } from "./enterpriseModels.js";
import { companyId, DEFAULT_COMPANY } from "./tenant.js";
import { effectivePolicy } from "./businessRules.js";
import { User, Shift, Attendance, Leave, Payroll, EmployeeDocument, Announcement, Notification } from "./models.js";
export async function migrateLegacy() {
  await Company.collection.updateOne({ _id: DEFAULT_COMPANY }, { $setOnInsert: { name: "PeopleFlow Workspace", slug: "default", active: true, policy: {}, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true });
  for (const model of [User, Shift, Attendance, Leave, Payroll, EmployeeDocument, Announcement, Notification]) {
    await model.collection.updateMany({ company: { $exists: false } }, { $set: { company: DEFAULT_COMPANY } });
  }
  // Old installations had a global unique shift-name index.
  const indexes = await Shift.collection.indexes().catch(() => []);
  if (indexes.some(i => i.name === "name_1" && i.unique)) await Shift.collection.dropIndex("name_1");
  await Shift.collection.createIndex({ company: 1, name: 1 }, { unique: true });
}
export async function getPolicy() {
  const company = await Company.findById(companyId()).lean();
  return effectivePolicy(company?.policy);
}
export async function holidayDates(from, to) {
  return (await Holiday.find({ date: { $gte: from, $lte: to } }).select("date").lean()).map(h => h.date);
}
