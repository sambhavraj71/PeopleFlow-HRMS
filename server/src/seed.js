import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "./models.js";
import { Company } from "./enterpriseModels.js";
import { migrateLegacy } from "./companies.js";
import { inCompany, DEFAULT_COMPANY } from "./tenant.js";
const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD;
const slug = (process.env.COMPANY_SLUG || "default").trim().toLowerCase();
if (!email || !password || password.length < 12 || !/^[a-z0-9-]{2,60}$/.test(slug)) throw new Error("Set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD (12+ chars), and optional COMPANY_SLUG");
await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/peopleflow");
try {
  await migrateLegacy();
  const c = slug === "default" ? await Company.findById(DEFAULT_COMPANY) : await Company.findOneAndUpdate({ slug }, { $setOnInsert: { slug, name: process.env.COMPANY_NAME || slug, active: true, policy: {} } }, { upsert: true, new: true });
  const existing = await User.collection.findOne({ email });
  if (existing && String(existing.company) !== String(c._id)) throw new Error("Email already registered in another company");
  if (!existing) await inCompany(c._id, async () => User.create({ name: "System Admin", email, passwordHash: await bcrypt.hash(password, 12), role: "admin" }));
  console.log("Workspace ready:", c.slug, email);
} finally { await mongoose.disconnect(); }
