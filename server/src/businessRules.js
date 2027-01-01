// Configuration is illustrative, not a statutory schedule. HR must validate rates before enabling.
export const DEFAULT_POLICY = Object.freeze({
  annual: 20, sick: 10, casual: 8, weekends: [0, 6],
  payrollEnabled: false, pfEmployeeRate: 0, pfEmployerRate: 0, pfWageCeiling: 0,
  esiEmployeeRate: 0, esiEmployerRate: 0, esiWageCeiling: 0, payrollEffectiveMonth: "", payrollNote: "",
  hrPolicy: "Contact HR for company-specific policy clarification."
});
export const effectivePolicy = (p = {}) => ({ ...DEFAULT_POLICY, ...p });
export function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return false;
  const d = new Date(s + "T00:00:00Z");
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === s;
}
export function workingDays(from, to, policy, holidays = []) {
  const excluded = new Set(holidays);
  let count = 0;
  if (!validDate(from) || !validDate(to) || from > to) return 0;
  for (let d = new Date(from + "T00:00:00Z"), end = new Date(to + "T00:00:00Z"); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    if (!policy.weekends.includes(d.getUTCDay()) && !excluded.has(d.toISOString().slice(0, 10))) count++;
  }
  return count;
}
const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
export function statutoryAmounts({ basic, gross, unpaidDeduction = 0, policy, profile = {}, month }) {
  const zero = { pfEmployee: 0, pfEmployer: 0, esiEmployee: 0, esiEmployer: 0, tds: 0, professionalTax: 0, total: 0 };
  if (!policy.payrollEnabled || month < policy.payrollEffectiveMonth) return zero;
  const paidBasic = Math.max(0, basic - unpaidDeduction);
  const pfBase = policy.pfWageCeiling > 0 ? Math.min(paidBasic, policy.pfWageCeiling) : paidBasic;
  const esiBase = Math.max(0, gross - unpaidDeduction);
  const pfEmployee = profile.pfEnabled !== false ? round(pfBase * policy.pfEmployeeRate / 100) : 0;
  const pfEmployer = profile.pfEnabled !== false ? round(pfBase * policy.pfEmployerRate / 100) : 0;
  const esi = profile.esiEnabled !== false && gross <= policy.esiWageCeiling;
  const esiEmployee = esi ? round(esiBase * policy.esiEmployeeRate / 100) : 0;
  const esiEmployer = esi ? round(esiBase * policy.esiEmployerRate / 100) : 0;
  const tds = round(profile.tdsMonthly || 0), professionalTax = round(profile.professionalTax || 0);
  return { pfEmployee, pfEmployer, esiEmployee, esiEmployer, tds, professionalTax, total: round(pfEmployee + esiEmployee + tds + professionalTax) };
}
