import { AsyncLocalStorage } from "node:async_hooks";
import mongoose from "mongoose";
export const DEFAULT_COMPANY = new mongoose.Types.ObjectId("000000000000000000000001");
const context = new AsyncLocalStorage();
export const inCompany = (id, fn) => context.run(String(id), fn);
export function companyId() {
  const id = context.getStore();
  if (!id) throw Object.assign(new Error("Company context required"), { status: 403 });
  return new mongoose.Types.ObjectId(id);
}
// Every tenant-owned model uses this plugin, including population queries.
export function tenantSchema(schema) {
  schema.add({ company: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true, index: true } });
  schema.pre("validate", function () {
    const id = companyId();
    if (this.isNew) this.company = id;
    if (String(this.company) !== String(id)) throw new Error("Company mismatch");
  });
  schema.pre("save", function () {
    if (String(this.company) !== String(companyId())) throw new Error("Company mismatch");
  });
  schema.pre(/^(find|count|update|delete|replace|distinct)/, function () {
    this.where({ company: companyId() });
    const update = this.getUpdate?.();
    if (update && (Array.isArray(update) || update.company || update.$set?.company || update.$unset?.company || update.$rename || update.$setOnInsert?.company)) {
      throw new Error("Company field cannot be modified");
    }
    if (this.getOptions().upsert) this.setUpdate({ ...update, $setOnInsert: { ...update?.$setOnInsert, company: companyId() } });
  });
  schema.pre("aggregate", function () { this.pipeline().unshift({ $match: { company: companyId() } }); });
  // No unscoped bulk APIs are used by application routes.
}
