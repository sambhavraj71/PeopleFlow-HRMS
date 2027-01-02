# PeopleFlow HRMS — Careers & secure Cloudinary edition

An integrated human-resource workspace with React/Vite, Express and MongoDB. This edition builds on the previous Enterprise ZIP and adds public careers, resume matching and private cloud storage. The live deployment has **not** been changed by this ZIP.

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

Requirements: Node.js 22.3+ (Node 24 tested), npm, MongoDB 7+ (Docker optional). For new uploads, a Cloudinary account and an encryption key are required.

1. Extract the ZIP and open the project folder in VS Code.
2. Start MongoDB with `docker compose up -d` or set `MONGO_URI` to your MongoDB/Atlas instance.
3. In the backend:

   ```bash
   cd server
   npm ci
   cp .env.example .env
   ```

   For Windows PowerShell use `Copy-Item .env.example .env`. Edit `server/.env`: set Mongo URI, a random **32+ character** JWT secret, a unique SEED_ADMIN_EMAIL, and a strong SEED_ADMIN_PASSWORD (12+ characters). Leave optional SMTP and AI credentials blank unless configured. To enable document and resume uploads, configure the Cloudinary variables below. Do not commit .env.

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

Back up MongoDB and the private document directory before using this edition. On startup, existing records without a company are assigned to the default workspace, and the old globally unique shift-name index is replaced with a company-scoped one. Existing login emails/passwords remain valid. Provision new tenants only after that migration. Existing payroll records are retained, not recalculated. The legacy document directory must point to the existing durable files if upgrading. A separate migration command is described below.

## Configure the new modules

- **Workspace Settings (Admin):** company name, paid leave entitlements, weekend numbers (0 Sunday ... 6 Saturday), general HR policy text.
- **Leave & Holidays (HR/Admin):** configure dates then inspect employee balances. Requests across New Year must be split into two. Leave requests store their calculated working-day count.
- **Branches (HR/Admin):** configure GPS coordinates and radius, activate branch and assign employees. Existing default workspace employees without a branch retain the earlier environment-based GPS policy. Employees in other workspaces without a branch have no geofence. All shifts currently use the server's configured SHIFT_TIMEZONE.
- **Payroll Settings (Admin):** verified rates, wage ceiling, effective month, policy note, enable deductions. **No statutory rates are hard-coded as legally correct; the feature starts disabled.** HR/Admin can update each employee's applicability, monthly TDS and professional tax. Generate drafts, inspect breakdown and approve. Payroll excludes company holidays/weekends for unpaid leave proration. Negative net drafts are skipped. The model uses simplified wage-base and eligibility rules; HR/payroll professionals must review actual contribution-period eligibility, exemptions, rounding and taxes. It does not calculate tax slabs, file statutory returns, transfer wages or certify compliance.
- **Recruitment (HR/Admin):** create jobs, candidates, interview date, update application stage, mark hired, create employee account with strong initial password. Start onboarding separately.
- **Employee Lifecycle:** create workflow, complete tasks, HR finalizes. Finalizing offboarding deactivates the employee account.
- **Performance:** HR assigns a goal, employee submits progress/self-review, another authorized HR/Admin reviews.
- **HR Assistant:** local help works without any key. Optional HR_AI_API_KEY, HR_AI_MODEL and HR_AI_ENDPOINT configure a compatible chat-completions service on the backend. The provider receives the question and generic HR policy, not a dump of the database. Never submit confidential personal information. Model answers are advisory and may be wrong; confirm with HR. If the provider fails, the assistant uses the local fallback. The local mode is deterministic, not a generative AI model.

## Public pages and recruitment

The login page includes **Start without login** (project overview, HRMS explanation and developer credit) and **Openings** (public job board). The overview credits the repository owner handle by default; set `VITE_PROJECT_AUTHOR` to the exact public name you wish to display.

1. Sign in as Admin or HR and open Recruitment.
2. Create a job with description, department, employment type, location and explicit job-related required/preferred skills. Keep “Publish on public Openings page” checked.
3. Public visitors see only open, published jobs belonging to active companies; they can filter by company and search. Existing jobs are deliberately internal until edited and published, so prior private listings are not accidentally exposed.
4. Visitors apply without login using a name, email, optional phone and one **PDF resume (5 MB max)** plus consent.
5. The candidate appears only in the posting company's Recruitment pipeline, with source, role, resume download, ATS match and score evidence. Admin/HR can filter by role, recheck against updated criteria, update stage, convert a hired applicant, and delete unconverted applications/resumes.
6. Closing or unpublishing a job prevents further public applications. A duplicate application for the same job/email is blocked.

## Explainable ATS matching (not a trained AI model)

Resume text is extracted on the server using a bounded PDF parser process (up to the first 10 pages, size limit 5 MB, time limit 12 seconds). No resume contents are sent to an external AI provider. The engine compares explicit job skills with text using boundaries and a small set of common technology aliases. It does **not** infer skill from name, demographics, contact details or other personal attributes.

- Required skills: 80% of score if preferred skills exist; otherwise 100%.
- Preferred skills: remaining 20% if both groups exist.
- Within each group, all listed skills have equal weight.
- Scanned/image-only, unreadable or password-protected PDFs get **manual review**, not an automatic zero. OCR and DOCX support are not included.
- The score reflects keyword evidence only, not verified expertise or overall job suitability. Synonyms, negation, layout, context and repeated keywords can cause errors. HR must review applicants and must not use the score as an automated rejection or hiring decision.
- New applications remain in `applied` status regardless of score. Criteria snapshots are stored with the score, and HR can recheck manually.

The existing optional generative HR Assistant is separate from resume scoring. We chose deterministic ATS matching rather than sending applicants' private resumes to an LLM.

## Cloudinary private document storage — required configuration

This edition uses **authenticated raw Cloudinary assets**, not public media URLs. Original uploads are encrypted with AES-256-GCM before transfer; MongoDB retains a randomized storage reference and metadata. Every download checks company/role/ownership first, then the backend fetches and decrypts the asset. The frontend never gets the Cloudinary URL or secret. This covers all newly uploaded employee documents (PDF/JPG/PNG) and applicant PDF resumes. Generated payslips continue to be rendered on demand rather than stored.

Create a Cloudinary account/environment and obtain cloud name, API key and secret from that environment. Set these values in `server/.env` for local development or Render backend environment variables:

```env
FILE_STORAGE_DRIVER=cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
FILE_ENCRYPTION_KEY=your_32_byte_base64_key
```

Generate the key once with:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Keep the key secret and backed up in a secure secret manager. Keep it identical across deploys; changing/loss of the key makes previously encrypted uploads unreadable. Do not place any of these secrets in the frontend, Git, screenshots, or chat. New uploads fail safely with an informative error if Cloudinary/key configuration is missing; other HR modules can still be used. Test with synthetic documents before handling real personal data. Provider quotas, costs, deletion/backup behavior and region must be reviewed for your organization.

For local-only tests use `FILE_STORAGE_DRIVER=local` and the same key format, **only outside production**. This explicit test mode encrypts local files and is not the production storage path.

### Existing documents

Existing legacy uploads remain readable through the previous local directory while available. The new server will not silently discard or automatically upload old documents. If you have the original disk/files and want Cloudinary storage, back up MongoDB and local documents, configure the cloud values above, and on an authorized host with that old directory mounted run:

```bash
cd server
npm run migrate:documents
```

This copies each file to authenticated encrypted Cloudinary storage, verifies the decrypted bytes and updates its database reference only if the original matches. Local originals are retained as a backup; after verifying the migration, manage those copies according to your retention policy. Files already lost on an ephemeral host cannot be recovered by this command. Keep old encryption key backups and avoid running multiple migrations simultaneously.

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

All protected routes accept Authorization: Bearer <JWT>. Public career routes intentionally need no login and expose only published job metadata. HR/Admin restrictions are enforced in Express; tenant scope is set server-side from the verified user. See `server/src/enterpriseRoutes.js` for full validation schemas.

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
| GET | /api/public/openings | Public job listing |
| GET | /api/public/openings/:id | Public job details |
| POST | /api/public/openings/:id/apply | Public multipart PDF application |
| GET | /api/candidates/:id/resume | Authorized resume download |
| POST | /api/candidates/:id/recheck | Recompute match from stored resume |
| DELETE | /api/candidates/:id | Delete unconverted candidate and resume |

## Deployment and limitations

For Render or other hosting: deploy the server as a Node service and client as a static Vite site; set CLIENT_URL, VITE_API_URL, database URI and JWT secret. Run the seed/provisioning command on the target database. Set the Cloudinary and encryption variables in the backend service only. Use DOCUMENT_STORAGE_DIR only for existing legacy files or the explicit local development driver. HTTPS is required for browser GPS.

For a real organization, add applicant email verification/anti-bot measures, malware scanning, formal data retention and applicant privacy controls, accessibility testing, and complete a security review, dependency audit, privacy and payroll compliance review, backup/recovery strategy, session hardening, pagination, audit logs, transactional review/leave reservation handling and load testing. Concurrent administrative changes and multi-document workflows are not guaranteed atomic on standalone MongoDB. GPS is browser-reported and not proof against spoofing. Existing JWT localStorage authentication is retained; production session design should be hardened. New AI, payroll and tenant features are functional MVP workflows, not a certified enterprise product.

Original project documentation (historical) is preserved separately as README-v1.md.
