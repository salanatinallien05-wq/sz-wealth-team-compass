# SZ Wealth employee portal and operating capacity

## Outcome
Extend the Command Center into a secure employee portal, approval workspace and operational planning tool. Build in the requested order: individual access → time clock and daily KPIs → payroll and time off → role queues and capacity → follow-up, quality and integrations.

Payroll, pay rates, commissions, payouts and company financial reporting remain **Shakivia-only**. Eva reviews the team's timesheets and corrections but cannot approve her own time; Shakivia reviews Eva's time. Employees access their own private records and the operational tools assigned to their role.

## Current foundation and changes required
Confirmed in the current app and saved records:
- Eight team profiles and separate owner, manager and employee roles exist. Eva is a manager; the seven team sign-in emails and all start dates are still blank. Shakivia confirmed a **40-hour expected workweek**; keep it editable per profile and separate from recorded unpaid breaks.
- Basic clock-in, clock-out, generic KPIs, a weekly KPI tab, private messaging and separate Team Updates screens exist. Clock-out currently records time only after the KPI form is submitted; change this to record the punch immediately and track the report separately as pending.
- Payroll currently generates when an owner opens the workspace, totals gross shift time and leaves the amount for manual entry. Replace this with scheduled, approval-based payroll.
- Time off is not implemented. Break events, timesheet approvals, punch corrections, role-specific KPI templates and capacity planning need to be added.
- There are no configured scheduled jobs or connected external services, and the operations queue contains no current workload records. Existing tool labels are not live integrations.
- Earlier checks passed six schedule/privacy/routing tests and opened the public pages without browser errors. Signed-in employee/manager approval and payroll flows remain unverified; they are mandatory before rollout.

## Build order and estimated effort
Estimates are active implementation and testing time after approval, not delivery promises. Waiting for records, permissions or policy decisions is additional. Each phase gets a reviewable checkpoint; no work continues automatically between chats.

### 1. Individual accounts and permissions — 1–2 working days
- Keep the supplied roster: Shakivia—Owner; Eva—Operations Manager; Yen—Admin and Onboarding; Empris—Consultant and Client Onboarding; Jane—Community Admin; Maxine and Angelo—Dispute Specialists; Ally—Automations and Tech.
- Match profiles to verified sign-in identities, retain original ownership, and allow missing names/emails/start dates to be completed later without inventing identities.
- Enforce assigned-role access both on screens and saved records. Eva gets team time review, except her own; Shakivia alone gets finance and pay.
- Employee dashboard shows personal hours, KPI history, requests and assigned work. Management dashboard shows active shifts, missing punches/KPIs and pending reviews.
- Set expected weekly hours to the confirmed **40-hour target**, editable per profile. Use Mon–Fri, 9 a.m.–5 p.m. ET and a 60-minute unpaid break as the standard schedule; recorded breaks still deduct from worked time.
- Test account linking, deactivation, private-data boundaries and direct attempts to change roles.

### 2. Time clock, corrections and role KPIs — 2–3 working days
- Record exact clock-in, break start/end and clock-out events. Deduct recorded unpaid breaks; flag missing breaks/punches rather than fabricate them.
- Clicking Clock out closes the shift immediately using the server-received timestamp and then opens its daily KPI. Closing or abandoning the form leaves the punch intact and the KPI pending; retry cannot create another punch.
- Employee timesheets show raw punches, net hours, review status and correction requests. Require a correction reason and retain original values, requester, reviewer, decision, timestamps and before/after values.
- Eva approves other employees' time and corrections; Shakivia approves Eva's. Never permit self-approval. Extra hours are flagged; overtime calculations remain disabled until rules are supplied.
- Draft editable daily templates for Disputes, Admin, Consultant, Billing, Community, Tech and Operations. Each captures completed work, pending follow-ups, blockers and support needed; associate submissions with a version of the role template.
- Keep the separate weekly KPI tab and recurring Friday 6 p.m. ET in-app reminder for outstanding submissions.
- Store company deadlines in ET with daylight-saving handling; let employees display punches in their local time zone.

### 3. Owner payroll and invoices — 2–3 working days
- Automatically generate one draft per employee/pay period every Friday at 5 p.m. ET, even when nobody is signed in. Pay period is Monday–Friday, not a rolling previous-Friday window.
- Use only approved net hours, applicable effective-dated pay rates, approved paid leave/holidays and owner-approved commissions. Show missing rates, missing punches, pending corrections and unapproved time as review items rather than guessed pay.
- Separate deliverable-based contractor invoices from hourly time, with approved deliverables, agreed amounts and owner review.
- Owner reviews itemized invoices, downloads a PDF, approves them and marks Paid after sending payment. No automatic bank transfer, tax withholding or statutory payroll service is implied.
- Snapshot approved calculation inputs and preserve adjustments. Paid invoices cannot be silently recalculated. Include Friday punches arriving at/after cutoff through flagged reconciliation without moving legitimate Friday hours into the next week.
- Until rates/commission and contractor terms are supplied, calculated invoices remain blocked for payment approval; the review screens can still be built and tested with isolated sample records.

### 4. Time off, holidays and resources — 2–3 working days
- Requests capture dates, requested hours and reason, with pending/approved/denied status and employee in-app notifications when reviewed.
- Management reviews requests within permitted scope; owner determines paid/unpaid treatment for payroll and reviews Eva's requests. Avoid self-approval and double counting overlap between time worked, leave and holidays.
- Team calendar shows approved absence availability without exposing private reasons. Owner edits company holidays and paid/unpaid treatment.
- Hold PTO balances and accrual calculations until Shakivia confirms whether they are needed and provides rules.
- Resource area contains schedules, onboarding checklists, policies and SOPs. Track acknowledgment against the exact policy version; management can see who has acknowledged it.
- Use the existing SOPs while waiting for current uploads; do not invent official policy or holiday dates.

### 5. Daily queues, Messaging Center and Eva's escalations — 2–3 working days
- Start with dispute work, then onboarding, consultant follow-ups and support. Views include assigned to me, due today, overdue and blocked; every item requires owner, due date, status and next action.
- Eva's escalation queue consolidates overdue work, missing onboarding documents, inactive monitoring and missed client updates. Permit audited reassignment, including coverage during absence, and send owner decisions to Shakivia's approval queue.
- Give Messaging Center its own tab for operational conversations, preserving private conversations. Keep Team Updates separate for announcements, policy/schedule changes and durable reminders.
- Turn a message into an assigned task with a source link. A task's visibility must never expose a private conversation to someone who could not read it.
- Test with an imported sample of the team's current workload, preserving original references and showing unassigned/missing data explicitly.

### 6. Four-week capacity and controlled growth — 2–3 working days
- Show dispute rounds and new starts due per week, realistic team capacity, committed work and expected carryover.
- Base capacity on editable confirmed throughput/effort assumptions, available staffed hours, approved absence/holidays and reserved time for reviews/support—not the 5,000-client goal itself.
- Carry backlog forward week by week. Keep dispute rounds and onboarding units separate unless a documented effort conversion makes combined comparisons valid.
- Include a promotion scenario for proposed new starts and a constrained intake estimate based on the bottleneck. Missing assumptions show 'not calibrated,' not a reassuring green indicator.
- Treat 5,000 active clients as a long-term planning target. Calibrate thresholds with current workload and observed throughput before recommending increased intake.

### 7. Follow-up, quality review and connected handoffs — 3–5 working days, provider access dependent
- Track last actual client update and next promised update, flag missed promises, and link follow-ups to the assigned queue.
- Add Eva's quality review queue with checklist/version, pass/rework outcome, reviewer, reason and follow-up owner.
- Inspect supported access in GoHighLevel, DisputeFox, COMMAS and Skool before selecting integrations. Preserve those services; do not substitute providers or claim automatic sync where no supported interface exists.
- Prefer verified provider events/webhooks; retain original IDs, deduplicate deliveries, track last successful sync and actionable handoff failures. A reconciliation path handles missed events without silently overwriting newer edits.
- Begin with CSV/JSON imports where access is unavailable. Request credentials only through the secure connection/secret flow, never chat. Owner-only payment details must not enter employee operational queues.

### 8. Full-flow pilot and rollout — 2–3 working days
- Exercise isolated employee, Eva-like manager and owner test accounts end-to-end: login → break-tracked shift → immediate clock-out → pending/submitted KPI → correction → authorized approval → payroll draft → invoice download → mark Paid.
- Test time-off review/notification/payroll, holiday overlap, policy acknowledgment, task-from-message privacy, escalations, reassignment and four-week carryover.
- Verify other employees' records and all finance remain inaccessible, Eva cannot approve herself, retries do not duplicate punches/invoices, and scheduled jobs run signed out across ET daylight-saving boundaries.
- Check desktop/mobile and remove temporary verification records. Run the current-workload pilot through at least one real weekly cutoff before wider rollout, then adjust capacity assumptions with Shakivia and Eva.

**Planning envelope:** approximately 16–25 working days of active effort across all phases, plus a real weekly pilot and any waiting on external access or policy decisions. Phases 1–2 are the first approval checkpoint, not a promise to ship every phase at once.

## What Shakivia needs to provide
**To start:** approval of this build order. No credentials are needed to build the first screens and isolated tests.

**Before team rollout:** full names, sign-in emails and start dates. Expected weekly hours are confirmed at 40; emails can be added later as requested.

**Before live payroll:** effective dates and hourly rates; commission eligibility/calculation/approval rules; contractor deliverables/rates; paid holiday and leave rules; overtime policy and any rounding rules. No overtime calculation is enabled beforehand.

**For leave/resources:** holiday dates, whether PTO balances are needed, and current schedules, checklists, policies and SOPs.

**For workload/capacity pilot:** a CSV/JSON export with internal client reference, current stage/round, assigned person, due date, status, blocker, last update and next promised update; observed weekly completed rounds/new starts or typical minutes per unit. Use internal references rather than credit reports, identity documents or sensitive financial records.

**For integrations:** which system is authoritative for each operational field, access to supported exports/events, and connection permissions when prompted securely. Missing provider access does not block the portal build, but blocks live integration verification.

## Hosting and implementation details
- Lovable Cloud supports unattended scheduling; no jobs are configured in the current project. Persist Friday reminders and payroll runs so they do not depend on open browser tabs.
- Use ET-aware scheduling with duplicate-run protection and catch-up handling. Friday jobs may begin within a short delay (roughly under a minute); do not promise exact-second external delivery.
- Keep TanStack routes and authenticated server functions. Apply additive Cloud migrations with grants and row-level policies; use typed records for time, approvals, pay, leave, alerts, work items and integration events.
- Enforce access and audit invariants in the database as well as server actions, including immutability of raw punches and paid invoice snapshots. Link verified identities server-side; never trust user-editable role metadata or arbitrary email claims.
- Use page-sized/filterable queries and indexed ownership/due-date fields for the 5,000-client target rather than loading the whole workspace on every page.
- Preserve existing public URLs and source migration blockers. Existing production records/user exports and the encrypted archive key remain separate pending migration items, not evidence of a completed migration.
- On approval, update the project roadmap and standing rules with this scope before implementation; plan mode has intentionally made no further app or database changes.