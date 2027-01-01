# PeopleFlow HRMS — expanded MERN edition

An integrated human-resource workspace with React/Vite, Express and MongoDB. This source ZIP extends the original PeopleFlow code; the original live deployment has **not** been updated by these changes.

## Modules

Original: employee directory, role-based authentication, shift management, GPS attendance, leave workflows, monthly payroll and PDF slips, private document verification, analytics and CSV exports, announcements and notifications.

New:
- **Statutory payroll settings** — configurable employee/employer PF and ESI rates, wage caps, effective month and documented policy, HR-entered employee-specific monthly TDS and professional tax. Deduction breakdown in payroll records, CSV and PDF. Draft recalculation keeps its original policy/profile snapshot; approved payroll remains locked.
- **Leave & Holidays** — annual/sick/casual entitlements, working-day calculations, holiday calendar, pending reservations, remaining balances and approval workflow.
- **Attendance Corrections** — submit past actual punch times, review notes, approve/reject, update attendance and recalculate working/shift statistics without falsely claiming GPS verification.
- **Recruitment** — job openings, candidates, pipeline stages, interview date, notes and conversion of hired candidates into employee accounts.
- **Employee Lifecycle** — onboarding/offboarding checklists, due dates, employee/HR task completion and HR finalization, which deactivates the account on offboarding.
- **Performance** — assigned goal, KPI, target, progress, employee self-review and HR rating/feedback.
- **Multi-company** — isolated data contexts derived from the authenticated account; administrator provisioning per company; global unique login email.
- **Branches** — add/update offices, assign employees, optional branch-specific geofence, branch directory.
- **HR Assistant** — read-only local contextual helpdesk, plus optional server-configured OpenAI-compatible text model. External AI is not required to run the app.

## Quick start

Requirements: Node.js 20+ (Node 24 tested), npm, MongoDB 7+ (Docker optional).

1. Extract the ZIP and open the project folder in VS Code.
2. Start MongoDB with `docker compose up -d` or set `MONGO_URI` to your MongoDB/Atlas instance.
3. In the backend:

   ```bash
   cd server
   npm ci
   cp .env.example .env
   ```

   For Windows PowerShell use `Copy-Item .env.example .env`. Edit `server/.env`: set Mongo URI, a random **32+ character** JWT secret, a unique SEED_ADMIN_EMAIL, and a strong SEED_ADMIN_PASSWORD (12+ characters). Leave optional SMTP and AI credentials blank unless configured. Do not commit .env.

   ```bash
   npm run seed
   npm run dev
   ```

4. In a separate terminal:

   ```bash
   cd client
   npm ci
   cp .env.example .env
   npm run dev
   ```

5. Open http://localhost:5173 and log in using the admin credentials you configured. Use Employees to create employee/HR accounts. The former hard-coded demo credentials were removed from the login screen.

## Multi-company workspace provisioning

The seed command provisions a workspace and its admin. The default workspace uses `COMPANY_SLUG=default`. To create another company, set a different COMPANY_SLUG and COMPANY_NAME, plus a unique admin email and strong password, and run `npm run seed` again against the same Mongo database. Sign in with the corresponding admin account. Users cannot choose another company via a request header or URL.

This is a tenant-isolated HRMS foundation, not a commercial SaaS billing/account-subscription platform. Company administration is deployment-operator provisioned; no public registration or billing page is included. Admins and HR manage only their company's records. Branches are within a company; they do not restrict HR to a particular branch.

### Upgrading an existing database

Back up MongoDB and the private document directory before using this edition. On startup, existing records without a company are assigned to the default workspace, and the old globally unique shift-name index is replaced with a company-scoped one. Existing login emails/passwords remain valid. Provision new tenants only after that migration. Existing payroll records are retained, not recalculated. The document storage directory must point to the existing durable documents if upgrading.

## Configure the new modules

- **Workspace Settings (Admin):** company name, paid leave entitlements, weekend numbers (0 Sunday ... 6 Saturday), general HR policy text.
- **Leave & Holidays (HR/Admin):** configure dates then inspect employee balances. Requests across New Year must be split into two. Leave requests store their calculated working-day count.
- **Branches (HR/Admin):** configure GPS coordinates and radius, activate branch and assign employees. Existing default workspace employees without a branch retain the earlier environment-based GPS policy. Employees in other workspaces without a branch have no geofence. All shifts currently use the server's configured SHIFT_TIMEZONE.
- **Payroll Settings (Admin):** verified rates, wage ceiling, effective month, policy note, enable deductions. **No statutory rates are hard-coded as legally correct; the feature starts disabled.** HR/Admin can update each employee's applicability, monthly TDS and professional tax. Generate drafts, inspect breakdown and approve. Payroll excludes company holidays/weekends for unpaid leave proration. Negative net drafts are skipped. The model uses simplified wage-base and eligibility rules; HR/payroll professionals must review actual contribution-period eligibility, exemptions, rounding and taxes. It does not calculate tax slabs, file statutory returns, transfer wages or certify compliance.
- **Recruitment (HR/Admin):** create jobs, candidates, interview date, update application stage, mark hired, create employee account with strong initial password. Start onboarding separately.
- **Employee Lifecycle:** create workflow, complete tasks, HR finalizes. Finalizing offboarding deactivates the employee account.
- **Performance:** HR assigns a goal, employee submits progress/self-review, another authorized HR/Admin reviews.
- **HR Assistant:** local help works without any key. Optional HR_AI_API_KEY, HR_AI_MODEL and HR_AI_ENDPOINT configure a compatible chat-completions service on the backend. The provider receives the question and generic HR policy, not a dump of the database. Never submit confidential personal information. Model answers are advisory and may be wrong; confirm with HR. If the provider fails, the assistant uses the local fallback. The local mode is deterministic, not a generative AI model.

## Tests

```bash
cd server
npm test
```

Mongo-backed integration test uses a uniquely named temporary database, provisions two test companies, starts its own backend, runs workflows and drops only the temporary test database. Use a disposable local Mongo instance with sufficient permissions and a free port.

```bash
TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm run test:integration
```

PowerShell: `$env:TEST_MONGO_URI="mongodb://127.0.0.1:27017"; npm run test:integration`.

```bash
cd ../client
npm run build
```

## Main new API endpoints

All protected routes accept Authorization: Bearer <JWT>. HR/Admin restrictions are enforced in Express; tenant scope is set server-side from the verified user. See `server/src/enterpriseRoutes.js` for full validation schemas.

| Method | Endpoint | Function |
|---|---|---|
| GET/PATCH | /api/workspace | Workspace and admin policy |
| GET/POST | /api/branches | List/create branches |
| PATCH | /api/branches/:id | Update branch |
| PATCH | /api/employees/:id/branch | Assign branch |
| PATCH | /api/employees/:id/tax-profile | Set statutory employee profile |
| GET/POST | /api/holidays | Holiday calendar |
| DELETE | /api/holidays/:id | Remove holiday |
| GET | /api/leave-balances?year=2027 | Entitlements and balance |
| GET/POST | /api/attendance-corrections | Correction requests |
| PATCH | /api/attendance-corrections/:id | Review correction |
| GET/POST | /api/jobs | Job openings |
| PATCH | /api/jobs/:id | Close/reopen |
| GET/POST | /api/candidates | Candidate pipeline |
| PATCH | /api/candidates/:id | Update stage |
| POST | /api/candidates/:id/convert | Create employee from hire |
| GET/POST | /api/lifecycle | Checklists |
| PATCH | /api/lifecycle/:id/task | Update task |
| PATCH | /api/lifecycle/:id/complete | Complete workflow |
| GET/POST | /api/performance | Goals and reviews |
| PATCH | /api/performance/:id/progress | Self-review |
| PATCH | /api/performance/:id/review | HR rating |
| POST | /api/assistant | HR helpdesk |

## Deployment and limitations

For Render or other hosting: deploy the server as a Node service and client as a static Vite site; set CLIENT_URL, VITE_API_URL, database URI and JWT secret. Run the seed/provisioning command on the target database. Persist private documents using DOCUMENT_STORAGE_DIR on a mounted storage volume. HTTPS is required for browser GPS.

For a real organization, complete a security review, dependency audit, privacy and payroll compliance review, backup/recovery strategy, session hardening, pagination, audit logs, transactional review/leave reservation handling and load testing. Concurrent administrative changes and multi-document workflows are not guaranteed atomic on standalone MongoDB. GPS is browser-reported and not proof against spoofing. Existing JWT localStorage authentication is retained; production session design should be hardened. New AI, payroll and tenant features are functional MVP workflows, not a certified enterprise product.

Original project documentation (historical) is preserved separately as README-v1.md.
