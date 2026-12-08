import type { Json } from "@/integrations/supabase/types";

export type AccessRole = "owner" | "manager" | "employee";
export type WorkspaceValues = Record<string, Json> & {
  active?: Json; unlimited?: Json; members?: Json; paused?: Json; mrr?: Json; software?: Json; ads?: Json;
  name?: Json; owner?: Json; status?: Json; due?: Json; audience?: Json; sales?: Json; revenue?: Json;
  steps?: Json; done?: Json; shifts?: Json; milliseconds?: Json; amount?: Json; ending?: Json; notes?: Json;
  title?: Json; department?: Json; kind?: Json; workflow?: Json; assignee?: Json; assigneeEmail?: Json;
  priority?: Json; summary?: Json; managementNotes?: Json; private?: Json; client?: Json; round?: Json;
  issue?: Json; createdAt?: Json; createdBy?: Json; history?: Json; source?: Json; note?: Json; updatedAt?: Json;
};

export type Profile = {
  id: string;
  userId: string | null;
  email: string | null;
  name: string;
  title: string;
  department: string;
  kpiRole: string;
  access: AccessRole;
  startDate: string | null;
  schedule: { days: string[]; start: string; end: string; breakMinutes: number };
  expectedWeeklyHours: number;
  active: boolean;
  rate?: { type: "hourly" | "contractor"; amount: string } | null;
};

export type DirectoryEntry = { name: string; title: string; department: string };
export type WorkspaceRecord = {
  id: string;
  section: string;
  data: WorkspaceValues;
  version: number;
  ownerOnly: boolean;
  managerOnly: boolean;
};
export type ShiftBreak = { id: string; shiftId: string; userId: string; startedAt: string; endedAt: string | null };
export type KpiReport = { completed: number; followUps: number; notes: string };
export type DailyKpiReport = KpiReport & {
  completedWork: string;
  pending: string;
  blockers: string;
  support: string;
  role: string;
  templateVersion: number;
};
export type Shift = {
  id: string;
  userId: string;
  name: string;
  in: string;
  out: string | null;
  kpi: DailyKpiReport | null;
  kpiStatus: "Pending" | "Submitted";
  kpiSubmittedAt: string | null;
  kpiTemplateId: string | null;
  reviewStatus: "Pending" | "Approved" | "Needs correction";
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string;
  correctedBreakMinutes: number | null;
  breaks: ShiftBreak[];
  version: number;
};
export type KpiQuestion = { key: "completed" | "followUps" | "completedWork" | "pending" | "blockers" | "support"; label: string; type: "number" | "textarea"; required: boolean };
export type KpiTemplate = { id: string; role: string; version: number; title: string; questions: KpiQuestion[]; active: boolean; updatedAt: string };
export type TimeCorrection = {
  id: string;
  shiftId: string;
  userId: string;
  reason: string;
  original: { clockIn?: string; clockOut?: string | null; correctedBreakMinutes?: number | null; version?: number };
  proposedClockIn: string | null;
  proposedClockOut: string | null;
  proposedBreakMinutes: number | null;
  status: "Pending" | "Approved" | "Denied";
  reviewerId: string | null;
  reviewedAt: string | null;
  reviewNote: string;
  createdAt: string;
};
export type AppNotification = { id: string; kind: string; title: string; body: string; href: string; readAt: string | null; createdAt: string };
export type WeeklyKpi = KpiReport & {
  id: string;
  userId: string;
  name: string;
  ending: string;
  at: string;
};
export type Message = {
  id: string;
  channel: string;
  recipientId: string | null;
  body: string;
  authorId: string;
  authorName: string;
  sentAt: string;
};
export type Presence = { userId: string; name: string; at: string };
export type Receipt = { messageId: string; userId: string; name: string; at: string };
export type OperationsItem = { id: string; data: WorkspaceValues; private: boolean; version: number };
export type OperationsAccess = { email: string; departments: string[] };

export type WorkspaceData = {
  userId: string;
  email: string;
  name: string;
  owner: boolean;
  manager: boolean;
  blocked: boolean;
  requireProfile: boolean;
  me: Profile | null;
  profiles: Profile[];
  directory: DirectoryEntry[];
  records: WorkspaceRecord[];
  shifts: Shift[];
  weeklyKpis: WeeklyKpi[];
  messages: Message[];
  receipts: Receipt[];
  presence: Presence[];
  operations: OperationsItem[];
  operationsAccess: OperationsAccess[];
  kpiTemplates: KpiTemplate[];
  corrections: TimeCorrection[];
  notifications: AppNotification[];
  now: string;
  week: { ending: string; due: boolean };
};

export const standardWeeklyHours = 40;
export const kpiRoles = ["Disputes", "Admin", "Consultant", "Billing", "Community", "Tech", "Operations"];
export const departments = [
  "Admin Department",
  "General Department",
  "Consultant",
  "Maxine’s Dispute Team",
  "Operations",
  "Community",
  "Tech",
];
export const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const channels = [
  "Announcements",
  "Client operations",
  "Billing",
  "Dispute fulfillment",
  "Tech & automations",
  "Growth",
];

export type FieldType = "text" | "number" | "date" | "textarea" | string[];
export type FieldConfig = [key: string, label: string, type?: FieldType];
export type SectionConfig = { title: string; description: string; fields: FieldConfig[]; ownerOnly?: boolean; managerOnly?: boolean };

export const sectionConfigs: Record<string, SectionConfig> = {
  payroll: {
    title: "Payroll invoices",
    description:
      "Pay periods close Fridays at 5 p.m. Eastern. Drafts use completed shifts and generate after the cutoff. Enter the approved amount and mark Paid after payment clears.",
    ownerOnly: true,
    fields: [
      ["amount", "Pay amount (USD)", "number"],
      ["status", "Status", ["Draft", "Approved", "Paid"]],
      ["notes", "Adjustment or payment reference", "textarea"],
    ],
  },
  baseline: {
    title: "Business baseline",
    description: "Edit the aggregate figures from your business audit.",
    managerOnly: true,
    fields: [
      ["active", "Active clients", "number"],
      ["unlimited", "Paid-in-full unlimited", "number"],
      ["members", "Paying Skool members", "number"],
      ["paused", "Paused clients", "number"],
      ["mrr", "Skool MRR", "number"],
      ["software", "Monthly software", "number"],
      ["ads", "Monthly advertising", "number"],
    ],
  },
  clients: {
    title: "Client lifecycle",
    description:
      "Track cases by internal client reference. Keep identity documents, credit reports and tax files in their designated systems.",
    fields: [
      ["name", "Client reference"],
      ["stage", "Lifecycle stage", ["Welcome", "Intake pending", "Monitoring pending", "Tracker approval", "Approved for processing", "In dispute", "Review due", "Paused", "Completed"]],
      ["owner", "Owner"],
      ["source", "Payment source", ["COMMAS", "Skool", "Other"]],
      ["due", "Next follow-up", "date"],
      ["notes", "Handoff notes", "textarea"],
    ],
  },
  tasks: {
    title: "Tasks & deadlines",
    description: "Assign the next action and give it a due date.",
    fields: [
      ["name", "Task"],
      ["owner", "Owner"],
      ["due", "Due date", "date"],
      ["status", "Status", ["Open", "In progress", "Blocked", "Done"]],
      ["notes", "Details", "textarea"],
    ],
  },
  team: {
    title: "Team & roles",
    description: "Manage assignments and verify the current roster before rollout.",
    managerOnly: true,
    fields: [
      ["name", "Team member"],
      ["role", "Role"],
      ["area", "Ownership"],
      ["status", "Status", ["Confirmed", "Verify assignment", "Inactive"]],
    ],
  },
  sops: {
    title: "SOPs & workflows",
    description: "Edit workflow steps and check off work during a guided run.",
    fields: [
      ["name", "Workflow"],
      ["owner", "Owner"],
      ["status", "SOP status", ["Draft", "Ready", "Needs review"]],
      ["steps", "Workflow steps (one per line)", "textarea"],
    ],
  },
  payments: {
    title: "Billing & payments",
    description:
      "Reconcile COMMAS and Skool separately. Use processor references, without storing card or bank details.",
    ownerOnly: true,
    fields: [
      ["name", "Processor transaction reference"],
      ["client", "Client reference"],
      ["source", "Processor", ["COMMAS", "Skool"]],
      ["amount", "Amount", "number"],
      ["date", "Transaction date", "date"],
      ["status", "Status", ["Successful", "Failed", "Partial refund", "Refunded", "Pending review"]],
      ["owner", "Owner"],
      ["notes", "Reconciliation notes", "textarea"],
    ],
  },
  automation: {
    title: "Automations",
    description: "Track implementation, last checks, and failures across GoHighLevel, DisputeFox, Zapier and COMMAS.",
    fields: [
      ["name", "Automation"],
      ["system", "Systems"],
      ["owner", "Owner"],
      ["status", "Status", ["Published · monitor", "In progress", "Needs verification", "Blocked", "Planned"]],
      ["checked", "Last verified", "date"],
      ["notes", "Test or follow-up", "textarea"],
    ],
  },
  offers: {
    title: "Pricing & offers",
    description: "Manage pricing and promotions, then record leads, sales and collected revenue.",
    ownerOnly: true,
    fields: [
      ["name", "Offer or promotion"],
      ["type", "Type", ["Core offer", "Promotion", "Integration"]],
      ["source", "Processor", ["COMMAS", "Skool", "TBD"]],
      ["price", "Price", "number"],
      ["status", "Status", ["Active", "Verify pricing", "Historical", "Planned", "Paused"]],
      ["start", "Starts", "date"],
      ["end", "Ends", "date"],
      ["leads", "Leads", "number"],
      ["sales", "Sales", "number"],
      ["revenue", "Collected revenue", "number"],
      ["notes", "Terms and next steps", "textarea"],
    ],
  },
  opportunities: {
    title: "Revenue opportunities",
    description: "Assign follow-up and track projected upside from existing clients.",
    ownerOnly: true,
    fields: [
      ["name", "Opportunity"],
      ["audience", "Client segment"],
      ["owner", "Owner"],
      ["status", "Status", ["Identify", "Qualified", "In progress", "Won", "Closed"]],
      ["value", "Estimated value", "number"],
      ["due", "Next action date", "date"],
      ["notes", "Next action", "textarea"],
    ],
  },
};

export const operationsDepartments = ["Admin Department", "General Department", "Consultant", "Maxine’s Dispute Team"];
export const operationsKinds = ["Team updates", "Tasks", "Dispute rounds", "Onboarding issues", "Consultant follow-ups", "Unresolved issues", "Corrective actions", "Decisions", "Workflow changes"];
export const operationsWorkflows = ["Client onboarding", "Credit monitoring", "DisputeFox rounds", "Client progress calls", "GoHighLevel", "COMMAS", "Skool", "Daily clock-out", "Weekly KPIs", "SOP updates", "Team operations"];
export const operationsStatuses = ["Open", "In progress", "Blocked", "Needs review", "Completed"];
export const operationsPriorities = ["Routine", "High", "Urgent"];

export function expectedWeeklyHours(days: string[], start: string, end: string, breakMinutes: number) {
  const [startHour = 0, startMinute = 0] = start.split(":").map(Number);
  const [endHour = 0, endMinute = 0] = end.split(":").map(Number);
  return Math.round(days.length * ((endHour * 60 + endMinute - startHour * 60 - startMinute - breakMinutes) / 60) * 100) / 100;
}

export function isFinanceRecord(section: string, data: WorkspaceValues) {
  return ["tasks", "automation", "sops"].includes(section) &&
    /\b(?:payroll|payouts?|payments?|pricing|revenue|MRR|refunds?|invoice|billing)\b/i.test(String(data.name ?? ""));
}

export function reportingWeek(now = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const date = new Date(`${day}T00:00:00Z`);
  const weekday = date.getUTCDay();
  date.setUTCDate(date.getUTCDate() + (weekday === 6 ? -1 : 5 - weekday));
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hourCycle: "h23" }).format(now));
  return { ending: date.toISOString().slice(0, 10), due: weekday === 6 || (weekday === 5 && hour >= 18) };
}

export function weeklyKpiReminderDue(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  return parts.find((part) => part.type === "weekday")?.value === "Fri" && parts.find((part) => part.type === "hour")?.value === "18";
}

export function payrollWeek(time: Date) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(time);
  const date = new Date(`${day}T00:00:00Z`);
  let remaining = (5 - date.getUTCDay() + 7) % 7;
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hourCycle: "h23" }).format(time));
  if (remaining === 0 && hour >= 17) remaining = 7;
  date.setUTCDate(date.getUTCDate() + remaining);
  return date.toISOString().slice(0, 10);
}

export function recordedBreakMinutes(shift: Pick<Shift, "breaks" | "correctedBreakMinutes">) {
  if (shift.correctedBreakMinutes !== null) return shift.correctedBreakMinutes;
  return shift.breaks.reduce((total, item) => total + (item.endedAt ? Math.max(0, Date.parse(item.endedAt) - Date.parse(item.startedAt)) / 60_000 : 0), 0);
}

export function netShiftMilliseconds(shift: Pick<Shift, "in" | "out" | "breaks" | "correctedBreakMinutes">) {
  if (!shift.out) return 0;
  return Math.max(0, Date.parse(shift.out) - Date.parse(shift.in) - recordedBreakMinutes(shift) * 60_000);
}

export function isWorkspaceBlocked(owner: boolean, requireProfile: boolean, ownActive: boolean | null) {
  return !owner && (ownActive === null ? requireProfile : !ownActive);
}

export function canReviewTime(workspace: { userId: string; owner: boolean; manager: boolean; profiles: ReadonlyArray<Pick<Profile, "userId" | "access">> }, targetUserId: string) {
  if (workspace.userId === targetUserId) return false;
  if (workspace.owner) return true;
  if (!workspace.manager) return false;
  return workspace.profiles.find((profile) => profile.userId === targetUserId)?.access === "employee";
}

export function localDateTime(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
}

export function scheduleText(profile: Profile) {
  const days = profile.schedule.days.join(",") === "Mon,Tue,Wed,Thu,Fri" ? "Mon–Fri" : profile.schedule.days.join(", ");
  return `${days} · ${clock12(profile.schedule.start)}–${clock12(profile.schedule.end)} ET · ${profile.schedule.breakMinutes} min unpaid break · ${profile.expectedWeeklyHours} hrs/week`;
}

export function clock12(value: string) {
  const [h = 0, m = 0] = value.split(":").map(Number);
  return `${(h + 11) % 12 + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export function money(value: unknown) {
  return Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(Number(value) || 0);
}

export function dateTime(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" }) : "—";
}
