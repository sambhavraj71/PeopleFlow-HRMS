import test from "node:test";
import assert from "node:assert/strict";
import { effectivePolicy, workingDays, statutoryAmounts, validDate } from "../src/businessRules.js";
import { User } from "../src/models.js";
import { inCompany, DEFAULT_COMPANY } from "../src/tenant.js";

test("calendar excludes configured weekend and holidays", () => {
  assert.equal(workingDays("2026-12-25","2026-12-29",effectivePolicy(),["2026-12-25"]),2);
  assert.equal(workingDays("2026-12-26","2026-12-27",effectivePolicy()),0);
  assert.equal(validDate("2026-02-29"),false);
});
test("statutory deductions off by default and before effective month", () => {
  assert.equal(statutoryAmounts({basic:10000,gross:10000,policy:effectivePolicy(),month:"2026-01"}).total,0);
  assert.equal(statutoryAmounts({basic:10000,gross:10000,policy:effectivePolicy({payrollEnabled:true,payrollEffectiveMonth:"2027-01",pfEmployeeRate:12}),month:"2026-12"}).total,0);
});
test("statutory contribution calculation with illustrative rates", () => {
  const policy=effectivePolicy({payrollEnabled:true,payrollEffectiveMonth:"2026-01",pfEmployeeRate:10,pfEmployerRate:9,pfWageCeiling:15000,esiEmployeeRate:1,esiEmployerRate:3,esiWageCeiling:25000});
  const a=statutoryAmounts({basic:20000,gross:24000,unpaidDeduction:1000,policy,profile:{tdsMonthly:200,professionalTax:100},month:"2026-12"});
  assert.deepEqual(a,{pfEmployee:1500,pfEmployer:1350,esiEmployee:230,esiEmployer:690,tds:200,professionalTax:100,total:2030});
  assert.equal(statutoryAmounts({basic:20000,gross:26000,policy,profile:{pfEnabled:false},month:"2026-12"}).total,0);
});
test("tenant required for model writes and query execution", async () => {
  await assert.rejects(new User({name:"Test",email:"test@example.test",passwordHash:"test"}).validate(),/Company context required/);
  const u=new User({name:"Test",email:"test@example.test",passwordHash:"test"});
  await inCompany(DEFAULT_COMPANY,()=>u.validate());
  assert.equal(String(u.company),String(DEFAULT_COMPANY));
  await assert.rejects(User.find().exec(),/Company context required/);
});
