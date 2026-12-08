import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  channels,
  expectedWeeklyHours,
  isFinanceRecord,
  isWorkspaceBlocked,
  kpiRoles,
  operationsDepartments,
  operationsKinds,
  operationsPriorities,
  operationsStatuses,
  operationsWorkflows,
  payrollWeek,
  reportingWeek,
  sectionConfigs,
  standardWeeklyHours,
  weekDays,
  type AccessRole,
  type DailyKpiReport,
  type KpiQuestion,
  type KpiReport,
  type OperationsItem,
  type Profile,
  type WorkspaceData,
  type WorkspaceValues,
} from "@/lib/workspace-types";

type Context = {
  supabase: SupabaseClient<Database>;
  userId: string;
  claims: Record<string, unknown>;
};

type ProfileInput = {
  id?: string | undefined;
  email: string;
  name: string;
  title: string;
  department: string;
  kpiRole: string;
  access: AccessRole;
  startDate: string;
  active: boolean;
  expectedWeeklyHours?: number | undefined;
  schedule: { days: string[]; start: string; end: string; breakMinutes: number };
  rate?: { type: "hourly" | "contractor"; amount: string };
};

const ownerSections = new Set(["payments", "offers", "opportunities", "payroll"]);
const managerSections = new Set(["team", "baseline"]);
const validMessageChannels = new Set([...channels, "Direct"]);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: unknown, max = 200) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function emailFrom(context: Context) {
  return text(context.claims["email"], 200).toLowerCase();
}

async function accessFor(context: Context) {
  const { error: linkError } = await context.supabase.rpc("ensure_current_user");
  if (linkError) throw new Error(linkError.message);
  const [{ data: roles, error: roleError }, { data: settings }, { data: own }] = await Promise.all([
    context.supabase.from("user_roles").select("role").eq("user_id", context.userId),
    context.supabase.from("workspace_settings").select("require_profile").eq("id", "portal").maybeSingle(),
    context.supabase.from("profiles").select("*").eq("user_id", context.userId).maybeSingle(),
  ]);
  if (roleError) throw new Error(roleError.message);
  const owner = Boolean(roles?.some((row) => row.role === "owner"));
  const manager = owner || Boolean(roles?.some((row) => row.role === "manager"));
  const requireProfile = Boolean(settings?.require_profile);
  return { owner, manager, requireProfile, own, blocked: isWorkspaceBlocked(owner, requireProfile, own ? own.active : null) };
}

async function requireOwner(context: Context) {
  const access = await accessFor(context);
  if (!access.owner) throw new Error("Owner access required.");
  return access;
}

function validateKpi(value: KpiReport): KpiReport {
  const completed = Number(value?.completed);
  const followUps = Number(value?.followUps);
  const notes = text(value?.notes, 2000);
  if (!Number.isInteger(completed) || completed < 0 || !Number.isInteger(followUps) || followUps < 0 || !notes) {
    throw new Error("Complete all KPI fields before submitting.");
  }
  return { completed, followUps, notes };
}

function validateProfile(input: ProfileInput) {
  const email = text(input.email, 200).toLowerCase();
  if (email && !emailPattern.test(email)) throw new Error("Enter a valid sign-in email or leave it blank for later.");
  const name = text(input.name, 90);
  const title = text(input.title, 90);
  const department = text(input.department, 70);
  if (!name || !title || !department) throw new Error("Add a name, role and department.");
  if (!kpiRoles.includes(input.kpiRole)) throw new Error("Select a KPI form.");
  if (!['manager', 'employee'].includes(input.access) && input.access !== "owner") throw new Error("Select an access level.");
  const days = weekDays.filter((day) => Array.isArray(input.schedule.days) && input.schedule.days.includes(day));
  const start = text(input.schedule.start, 5);
  const end = text(input.schedule.end, 5);
  const breakMinutes = Number(input.schedule.breakMinutes);
  const scheduledHours = expectedWeeklyHours(days, start, end, breakMinutes);
  const hours = Number(input.expectedWeeklyHours ?? standardWeeklyHours);
  if (!days.length || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end) ||
    !Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes > 180 || !(scheduledHours > 0) ||
    !Number.isFinite(hours) || hours <= 0 || hours > 80 || Math.round(hours * 4) !== hours * 4) {
    throw new Error("Check the schedule, unpaid break and expected weekly hours (up to 80, in quarter-hour steps).");
  }
  if (input.startDate && Number.isNaN(Date.parse(`${input.startDate}T00:00:00Z`))) throw new Error("Enter a valid start date.");
  if (input.rate?.amount) {
    if (!["hourly", "contractor"].includes(input.rate.type) || !/^\d{1,6}(?:\.\d{1,2})?$/.test(input.rate.amount)) {
      throw new Error("Enter a valid pay type and rate.");
    }
  }
  return { email: email || null, name, title, department, days, start, end, breakMinutes, hours };
}

async function generatePayroll(context: Context) {
  const [{ data: shifts }, { data: existing }] = await Promise.all([
    context.supabase.from("shifts").select("user_id,user_name,clock_in,clock_out").not("clock_out", "is", null),
    context.supabase.from("workspace_records").select("id").eq("section", "payroll"),
  ]);
  const existingIds = new Set((existing ?? []).map((row) => row.id));
  const invoices = new Map<string, WorkspaceValues>();
  const currentWeek = payrollWeek(new Date());
  for (const shift of shifts ?? []) {
    if (!shift.clock_out) continue;
    const ending = payrollWeek(new Date(shift.clock_out));
    const id = `payroll:${ending}:${shift.user_id}`;
    const duration = Date.parse(shift.clock_out) - Date.parse(shift.clock_in);
    if (ending >= currentWeek || existingIds.has(id) || !Number.isFinite(duration) || duration < 0) continue;
    const invoice = invoices.get(id) ?? {
      name: shift.user_name,
      ending,
      shifts: 0,
      milliseconds: 0,
      status: "Draft",
      amount: "",
      notes: "",
      generatedAt: new Date().toISOString(),
    };
    invoice.shifts = Number(invoice.shifts) + 1;
    invoice.milliseconds = Number(invoice.milliseconds) + duration;
    invoices.set(id, invoice);
  }
  if (invoices.size) {
    const { error } = await context.supabase.from("workspace_records").upsert(
      [...invoices].map(([id, data]) => ({ id, section: "payroll", data: data as NonNullable<Json>, owner_only: true, manager_only: false })),
      { onConflict: "id", ignoreDuplicates: true },
    );
    if (error) throw new Error(error.message);
  }
}

export const getWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WorkspaceData> => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    const email = emailFrom(ctx);
    const name = access.own?.full_name || email || "Team member";
    const empty: WorkspaceData = {
      userId: ctx.userId,
      email,
      name,
      owner: access.owner,
      manager: access.manager,
      blocked: access.blocked,
      requireProfile: access.requireProfile,
      me: null,
      profiles: [],
      directory: [],
      records: [],
      shifts: [],
      weeklyKpis: [],
      messages: [],
      receipts: [],
      presence: [],
      operations: [],
      operationsAccess: [],
      kpiTemplates: [],
      corrections: [],
      notifications: [],
      now: new Date().toISOString(),
      week: reportingWeek(),
    };
    if (access.blocked) return empty;
    if (access.owner) await generatePayroll(ctx);

    const [profilesResult, rolesResult, ratesResult, recordsResult, shiftsResult, weeklyResult, messagesResult, receiptsResult, presenceResult, directoryResult, operationsResult, operationsAccessResult, breaksResult, correctionsResult, templatesResult, notificationsResult] = await Promise.all([
      ctx.supabase.from("profiles").select("*").order("full_name"),
      ctx.supabase.from("user_roles").select("profile_id,user_id,email,role"),
      access.owner ? ctx.supabase.from("pay_rates").select("*") : Promise.resolve({ data: [], error: null }),
      ctx.supabase.from("workspace_records").select("*"),
      ctx.supabase.from("shifts").select("*").order("clock_in", { ascending: false }),
      ctx.supabase.from("weekly_kpis").select("*").order("submitted_at", { ascending: false }),
      ctx.supabase.from("messages").select("*").order("sent_at", { ascending: false }),
      ctx.supabase.from("message_receipts").select("*"),
      ctx.supabase.from("presence").select("*"),
      ctx.supabase.rpc("get_team_directory"),
      ctx.supabase.from("operations_items").select("*"),
      access.owner ? ctx.supabase.from("operations_access").select("*") : Promise.resolve({ data: [], error: null }),
      ctx.supabase.from("shift_breaks").select("*").order("started_at"),
      ctx.supabase.from("time_corrections").select("*").order("created_at", { ascending: false }),
      ctx.supabase.from("kpi_templates").select("*").order("role").order("version", { ascending: false }),
      ctx.supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    const firstError = [profilesResult.error, rolesResult.error, ratesResult.error, recordsResult.error, shiftsResult.error,
      weeklyResult.error, messagesResult.error, receiptsResult.error, presenceResult.error, directoryResult.error,
      operationsResult.error, operationsAccessResult.error, breaksResult.error, correctionsResult.error, templatesResult.error,
      notificationsResult.error].find(Boolean);
    if (firstError) throw new Error(firstError.message);

    const roles = rolesResult.data ?? [];
    const rates = ratesResult.data ?? [];
    const profiles: Profile[] = (profilesResult.data ?? []).map((row) => {
      const role = roles.find((item) => item.profile_id === row.id)?.role ?? "employee";
      const rate = access.owner ? rates.find((item) => item.profile_id === row.id) : undefined;
      return {
        id: row.id,
        userId: row.user_id,
        email: row.email,
        name: row.full_name,
        title: row.title,
        department: row.department,
        kpiRole: row.kpi_role,
        access: role,
        startDate: row.start_date,
        schedule: {
          days: row.schedule_days,
          start: row.shift_start.slice(0, 5),
          end: row.shift_end.slice(0, 5),
          breakMinutes: row.break_minutes,
        },
        expectedWeeklyHours: Number(row.expected_weekly_hours),
        active: row.active,
        rate: rate ? { type: rate.rate_type as "hourly" | "contractor", amount: String(rate.amount) } : null,
      };
    });
    const records = (recordsResult.data ?? []).map((row) => {
      let data = (row.data ?? {}) as WorkspaceValues;
      if (!access.owner && row.section === "baseline") {
        const { mrr: _mrr, software: _software, ads: _ads, ...safe } = data;
        data = safe;
      }
      if (!access.owner && row.section === "clients") {
        const { source: _source, ...safe } = data;
        data = safe;
      }
      return { id: row.id, section: row.section, data, version: row.version, ownerOnly: row.owner_only, managerOnly: row.manager_only };
    });
    const me = profiles.find((profile) => profile.userId === ctx.userId) ?? null;
    return {
      ...empty,
      name: me?.name ?? name,
      me,
      profiles,
      directory: (directoryResult.data ?? []).map((row) => ({ name: row.full_name, title: row.title, department: row.department })),
      records,
      shifts: (shiftsResult.data ?? []).map((row) => ({
        id: row.id,
        userId: row.user_id,
        name: row.user_name,
        in: row.clock_in,
        out: row.clock_out,
        kpi: (row.daily_kpi as unknown as DailyKpiReport | null) ?? null,
        kpiStatus: row.kpi_status as "Pending" | "Submitted",
        kpiSubmittedAt: row.kpi_submitted_at,
        kpiTemplateId: row.kpi_template_id,
        reviewStatus: row.review_status as "Pending" | "Approved" | "Needs correction",
        reviewedBy: row.reviewed_by,
        reviewedAt: row.reviewed_at,
        reviewNote: row.review_note,
        correctedBreakMinutes: row.corrected_break_minutes,
        breaks: (breaksResult.data ?? []).filter((item) => item.shift_id === row.id).map((item) => ({
          id: item.id, shiftId: item.shift_id, userId: item.user_id, startedAt: item.started_at, endedAt: item.ended_at,
        })),
        version: row.version,
      })),
      weeklyKpis: (weeklyResult.data ?? []).map((row) => ({
        id: row.id,
        userId: row.user_id,
        name: row.user_name,
        ending: row.week_ending,
        completed: row.completed,
        followUps: row.follow_ups,
        notes: row.notes,
        at: row.submitted_at,
      })),
      messages: (messagesResult.data ?? []).map((row) => ({
        id: row.id,
        channel: row.channel,
        recipientId: row.recipient_id,
        body: row.body,
        authorId: row.author_id,
        authorName: row.author_name,
        sentAt: row.sent_at,
      })),
      receipts: (receiptsResult.data ?? []).map((row) => ({ messageId: row.message_id, userId: row.user_id, name: row.user_name, at: row.read_at })),
      presence: (presenceResult.data ?? []).map((row) => ({ userId: row.user_id, name: row.user_name, at: row.active_at })),
      operations: (operationsResult.data ?? []) as unknown as OperationsItem[],
      operationsAccess: (operationsAccessResult.data ?? []).map((row) => ({ email: row.email, departments: row.departments })),
      kpiTemplates: (templatesResult.data ?? []).map((row) => ({
        id: row.id, role: row.role, version: row.version, title: row.title,
        questions: row.questions as unknown as KpiQuestion[], active: row.active, updatedAt: row.updated_at,
      })),
      corrections: (correctionsResult.data ?? []).map((row) => ({
        id: row.id, shiftId: row.shift_id, userId: row.user_id, reason: row.reason,
        original: row.original_snapshot as unknown as { clockIn?: string; clockOut?: string | null; correctedBreakMinutes?: number | null; version?: number },
        proposedClockIn: row.proposed_clock_in, proposedClockOut: row.proposed_clock_out,
        proposedBreakMinutes: row.proposed_break_minutes, status: row.status as "Pending" | "Approved" | "Denied",
        reviewerId: row.reviewer_id, reviewedAt: row.reviewed_at, reviewNote: row.review_note, createdAt: row.created_at,
      })),
      notifications: (notificationsResult.data ?? []).map((row) => ({
        id: row.id, kind: row.kind, title: row.title, body: row.body, href: row.href, readAt: row.read_at, createdAt: row.created_at,
      })),
    };
  });

export const saveWorkspaceRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id?: string | undefined; section: string; data: WorkspaceValues; version?: number | undefined }) => input)
  .handler(async ({ data: input, context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    if (access.blocked) throw new Error("Your account has not been set up yet.");
    const config = sectionConfigs[input.section];
    if (!config) throw new Error("Invalid record section.");
    if ((ownerSections.has(input.section) || config.ownerOnly) && !access.owner) throw new Error("Owner access required.");
    if (managerSections.has(input.section) && !access.manager) throw new Error("Manager access required.");
    const existing = input.id ? (await ctx.supabase.from("workspace_records").select("*").eq("id", input.id).eq("section", input.section).maybeSingle()).data : null;
    if (!access.owner && existing?.owner_only) throw new Error("Owner access required.");
    const clean: WorkspaceValues = {};
    for (const [key] of config.fields) {
      if (input.data[key] !== undefined) clean[key] = input.data[key];
    }
    if (input.section === "sops" && Array.isArray(input.data.done)) clean.done = input.data.done;
    if (input.section !== "baseline" && !text(clean.name)) throw new Error("Enter a name or reference.");
    if (!access.owner) {
      if (input.section === "baseline") for (const key of ["mrr", "software", "ads"]) delete clean[key];
      if (input.section === "clients") delete clean.source;
      if (isFinanceRecord(input.section, clean) || isFinanceRecord(input.section, existing?.data as WorkspaceValues ?? {})) throw new Error("Owner access required.");
    }
    const data = { ...((existing?.data as WorkspaceValues | undefined) ?? {}), ...clean };
    const ownerOnly = access.owner ? Boolean(config.ownerOnly || isFinanceRecord(input.section, data)) : false;
    const managerOnly = managerSections.has(input.section);
    if (input.section === "payroll") {
      const amount = text(data.amount, 20);
      const status = text(data.status, 20);
      if (!access.owner || !input.id || !input.version || (amount && !/^\d{1,9}(?:\.\d{1,2})?$/.test(amount)) ||
        !["Draft", "Approved", "Paid"].includes(status) || (status !== "Draft" && !amount)) {
        throw new Error("Enter a valid amount before approving or marking paid.");
      }
    }
    const id = input.id || crypto.randomUUID();
    const result = input.version && existing
      ? await ctx.supabase.from("workspace_records").update({ data: data as NonNullable<Json>, owner_only: ownerOnly, manager_only: managerOnly, version: existing.version + 1, updated_at: new Date().toISOString() }).eq("id", id).eq("version", input.version).select("id")
      : await ctx.supabase.from("workspace_records").insert({ id, section: input.section, data: data as NonNullable<Json>, owner_only: ownerOnly, manager_only: managerOnly, created_by: ctx.userId }).select("id");
    if (result.error) throw new Error(result.error.message);
    if (!result.data?.length) throw new Error("This record changed. Refresh and try again.");
    return { ok: true };
  });

export const saveTeamProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: ProfileInput) => input)
  .handler(async ({ data: input, context }) => {
    const ctx = context as Context;
    const { own } = await requireOwner(ctx);
    const checked = validateProfile(input);
    const existing = input.id ? (await ctx.supabase.from("profiles").select("*").eq("id", input.id).maybeSingle()).data : null;
    const isOwnerProfile = existing?.id === own?.id || input.access === "owner";
    const role: AccessRole = isOwnerProfile ? "owner" : input.access === "manager" ? "manager" : "employee";
    const values = {
      email: checked.email,
      full_name: checked.name,
      title: checked.title,
      department: checked.department,
      kpi_role: input.kpiRole,
      start_date: input.startDate || null,
      schedule_days: checked.days,
      shift_start: checked.start,
      shift_end: checked.end,
      break_minutes: checked.breakMinutes,
      expected_weekly_hours: checked.hours ?? standardWeeklyHours,
      active: input.active !== false,
      updated_at: new Date().toISOString(),
    };
    const result = existing
      ? await ctx.supabase.from("profiles").update(values).eq("id", existing.id).select("id").single()
      : await ctx.supabase.from("profiles").insert(values).select("id").single();
    if (result.error) throw new Error(result.error.message);
    const profileId = result.data.id;
    const { error: roleError } = await ctx.supabase.from("user_roles").upsert({ profile_id: profileId, email: checked.email, role }, { onConflict: "profile_id" });
    if (roleError) throw new Error(roleError.message);
    if (input.rate?.amount) {
      const { error } = await ctx.supabase.from("pay_rates").upsert({ profile_id: profileId, rate_type: input.rate.type, amount: Number(input.rate.amount), updated_by: ctx.userId, updated_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
    } else {
      await ctx.supabase.from("pay_rates").delete().eq("profile_id", profileId);
    }
    return { ok: true, id: profileId };
  });

export const savePortalSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { requireProfile: boolean }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    await requireOwner(ctx);
    if (data.requireProfile) {
      const { data: active } = await ctx.supabase.from("profiles").select("id").eq("active", true).limit(1);
      if (!active?.length) throw new Error("Add at least one active team profile first.");
    }
    const { error } = await ctx.supabase.from("workspace_settings").upsert({ id: "portal", require_profile: data.requireProfile, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const clockShift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { out: boolean }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    if (access.blocked) throw new Error("Your account has not been set up yet.");
    const { data: open } = await ctx.supabase.from("shifts").select("*").eq("user_id", ctx.userId).is("clock_out", null).maybeSingle();
    if (data.out) {
      if (!open) throw new Error("No open shift.");
      const now = new Date().toISOString();
      const { data: closed, error } = await ctx.supabase.from("shifts").update({ clock_out: now, kpi_status: "Pending", version: open.version + 1 }).eq("id", open.id).is("clock_out", null).select("id");
      if (error) throw new Error(error.message);
      if (!closed?.length) throw new Error("This shift was already closed. Refresh to see the recorded punch.");
      const { error: breakError } = await ctx.supabase.from("shift_breaks").update({ ended_at: now }).eq("shift_id", open.id).eq("user_id", ctx.userId).is("ended_at", null);
      if (breakError) throw new Error("Clock-out was recorded, but the open break needs a correction review.");
      return { ok: true, shiftId: open.id };
    }
    if (open) throw new Error("You already have an open shift.");
    const { data: inserted, error } = await ctx.supabase.from("shifts").insert({ user_id: ctx.userId, user_name: access.own?.full_name || emailFrom(ctx) }).select("id").single();
    if (error) throw new Error(error.message);
    return { ok: true, shiftId: inserted.id };
  });

export const setShiftBreak = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { start: boolean }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    if (access.blocked) throw new Error("Your account has not been set up yet.");
    const { data: openShift } = await ctx.supabase.from("shifts").select("id").eq("user_id", ctx.userId).is("clock_out", null).maybeSingle();
    if (!openShift) throw new Error("Clock in before tracking a break.");
    const { data: openBreak } = await ctx.supabase.from("shift_breaks").select("*").eq("shift_id", openShift.id).is("ended_at", null).maybeSingle();
    if (data.start) {
      if (openBreak) throw new Error("You already have an open break.");
      const { error } = await ctx.supabase.from("shift_breaks").insert({ shift_id: openShift.id, user_id: ctx.userId });
      if (error) throw new Error(error.message);
    } else {
      if (!openBreak) throw new Error("No open break.");
      const { error } = await ctx.supabase.from("shift_breaks").update({ ended_at: new Date().toISOString() }).eq("id", openBreak.id).is("ended_at", null);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

function validateDailyKpi(value: DailyKpiReport): DailyKpiReport {
  const base = validateKpi(value);
  const completedWork = text(value?.completedWork, 2000);
  const pending = text(value?.pending, 2000);
  const blockers = text(value?.blockers, 2000);
  const support = text(value?.support, 2000);
  if (!completedWork || !pending || !blockers || !support) throw new Error("Complete every daily KPI question; enter None when there is no blocker or support need.");
  return { ...base, completedWork, pending, blockers, support, role: text(value.role, 30), templateVersion: Number(value.templateVersion) || 1 };
}

export const submitDailyKpi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { shiftId: string; templateId: string; report: DailyKpiReport }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    if (access.blocked || !access.own) throw new Error("An active team profile is required for role KPIs.");
    const [{ data: shift }, { data: template }] = await Promise.all([
      ctx.supabase.from("shifts").select("id,clock_out,version").eq("id", data.shiftId).eq("user_id", ctx.userId).maybeSingle(),
      ctx.supabase.from("kpi_templates").select("*").eq("id", data.templateId).eq("active", true).maybeSingle(),
    ]);
    if (!shift?.clock_out) throw new Error("Clock out before submitting this daily KPI.");
    if (!template || template.role !== access.own.kpi_role) throw new Error("Use the active KPI form assigned to your role.");
    const checked = validateDailyKpi(data.report);
    const report: DailyKpiReport = { ...checked, role: template.role, templateVersion: template.version };
    const { error } = await ctx.supabase.from("shifts").update({
      daily_kpi: report as unknown as NonNullable<Json>, kpi_status: "Submitted", kpi_submitted_at: new Date().toISOString(),
      kpi_template_id: template.id, kpi_template_version: template.version, version: shift.version + 1,
    }).eq("id", shift.id).eq("user_id", ctx.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

function optionalTimestamp(value: string | undefined) {
  const clean = text(value, 40);
  if (!clean) return null;
  const parsed = Date.parse(clean);
  if (!Number.isFinite(parsed)) throw new Error("Enter valid correction dates and times.");
  return new Date(parsed).toISOString();
}

export const requestTimeCorrection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { shiftId: string; reason: string; clockIn?: string | undefined; clockOut?: string | undefined; breakMinutes?: number | undefined }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    if (access.blocked) throw new Error("Your account has not been set up yet.");
    const reason = text(data.reason, 1000);
    if (reason.length < 3) throw new Error("Explain why this correction is needed.");
    const clockIn = optionalTimestamp(data.clockIn);
    const clockOut = optionalTimestamp(data.clockOut);
    const breakMinutes = data.breakMinutes === undefined || !Number.isFinite(data.breakMinutes) ? null : Math.round(data.breakMinutes);
    if (breakMinutes !== null && (breakMinutes < 0 || breakMinutes > 1440)) throw new Error("Break minutes must be between 0 and 1440.");
    if (!clockIn && !clockOut && breakMinutes === null) throw new Error("Enter at least one corrected value.");
    const { data: inserted, error } = await ctx.supabase.from("time_corrections").insert({
      shift_id: data.shiftId, user_id: ctx.userId, reason, original_snapshot: {}, proposed_clock_in: clockIn, proposed_clock_out: clockOut, proposed_break_minutes: breakMinutes,
    }).select("id").single();
    if (error) throw new Error(error.message);
    return { ok: true, id: inserted.id };
  });

export const reviewShift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { shiftId: string; decision: "Approved" | "Needs correction"; note?: string | undefined }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    if (accessBlocked(await accessFor(ctx))) throw new Error("Your account has not been set up yet.");
    const { error } = await ctx.supabase.rpc("review_shift", { _shift_id: data.shiftId, _decision: data.decision, _note: text(data.note, 1000) });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const reviewTimeCorrection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { correctionId: string; decision: "Approved" | "Denied"; note?: string | undefined }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    if (accessBlocked(await accessFor(ctx))) throw new Error("Your account has not been set up yet.");
    const { error } = await ctx.supabase.rpc("review_time_correction", { _correction_id: data.correctionId, _decision: data.decision, _note: text(data.note, 1000) });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

function accessBlocked(access: { blocked: boolean }) { return access.blocked; }

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as Context;
    const { error } = await ctx.supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", ctx.userId).is("read_at", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveKpiTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { role: string; questions: KpiQuestion[] }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    if (access.blocked || !access.manager) throw new Error("Manager access required.");
    if (!kpiRoles.includes(data.role) || data.questions.length !== 6) throw new Error("Choose a valid role and complete all six questions.");
    const keys = ["completed", "followUps", "completedWork", "pending", "blockers", "support"];
    const questions = data.questions.map((question, index) => {
      const label = text(question.label, 140);
      if (question.key !== keys[index] || !label || question.type !== (index < 2 ? "number" : "textarea")) throw new Error("The KPI form fields are invalid.");
      return { key: keys[index], label, type: question.type, required: true } as KpiQuestion;
    });
    const { data: current } = await ctx.supabase.from("kpi_templates").select("version").eq("role", data.role).order("version", { ascending: false }).limit(1).maybeSingle();
    const { error: deactivateError } = await ctx.supabase.from("kpi_templates").update({ active: false, updated_at: new Date().toISOString(), updated_by: ctx.userId }).eq("role", data.role).eq("active", true);
    if (deactivateError) throw new Error(deactivateError.message);
    const { error } = await ctx.supabase.from("kpi_templates").insert({ role: data.role, version: (current?.version ?? 0) + 1, title: `${data.role} daily KPI`, questions: questions as unknown as NonNullable<Json>, updated_by: ctx.userId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveWeeklyKpi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: KpiReport & { ending: string }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    if (access.blocked) throw new Error("Your account has not been set up yet.");
    if (data.ending !== reportingWeek().ending) throw new Error("Submit the current reporting week.");
    const kpi = validateKpi(data);
    const { error } = await ctx.supabase.from("weekly_kpis").upsert({
      user_id: ctx.userId,
      user_name: access.own?.full_name || emailFrom(ctx),
      week_ending: data.ending,
      completed: kpi.completed,
      follow_ups: kpi.followUps,
      notes: kpi.notes,
      submitted_at: new Date().toISOString(),
    }, { onConflict: "user_id,week_ending" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const sendWorkspaceMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { channel: string; body: string; recipientId?: string | undefined }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    if (access.blocked) throw new Error("Your account has not been set up yet.");
    if (!validMessageChannels.has(data.channel) || (data.channel === "Billing" && !access.owner)) throw new Error("Owner access required for Billing.");
    const body = text(data.body, 3000);
    if (!body) throw new Error("Enter a message.");
    if (data.channel === "Direct") {
      if (!data.recipientId || data.recipientId === ctx.userId) throw new Error("Select a team member.");
      const { data: recipient } = await ctx.supabase.from("presence").select("user_id").eq("user_id", data.recipientId).maybeSingle();
      if (!recipient) throw new Error("That team member is not available yet.");
    }
    const { error } = await ctx.supabase.from("messages").insert({
      channel: data.channel,
      recipient_id: data.channel === "Direct" ? data.recipientId! : null,
      body,
      author_id: ctx.userId,
      author_name: access.own?.full_name || emailFrom(ctx),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const markWorkspaceMessagesRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { ids: string[] }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    const ids = [...new Set(data.ids)].slice(0, 30);
    if (!ids.length) return { ok: true };
    const { error } = await ctx.supabase.from("message_receipts").upsert(ids.map((messageId) => ({
      message_id: messageId,
      user_id: ctx.userId,
      user_name: access.own?.full_name || emailFrom(ctx),
    })), { onConflict: "message_id,user_id", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateWorkspacePresence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    if (access.blocked) return { ok: false };
    const { error } = await ctx.supabase.from("presence").upsert({ user_id: ctx.userId, user_name: access.own?.full_name || emailFrom(ctx), active_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveOperationsAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string; departments: string[] }) => input)
  .handler(async ({ data, context }) => {
    const ctx = context as Context;
    await requireOwner(ctx);
    const email = text(data.email, 200).toLowerCase();
    if (!emailPattern.test(email)) throw new Error("Enter the employee’s sign-in email.");
    const departments = operationsDepartments.filter((department) => data.departments.includes(department));
    const { error } = await ctx.supabase.from("operations_access").upsert({ email, departments, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveOperationsItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id?: string | undefined; version?: number | undefined; data: WorkspaceValues }) => input)
  .handler(async ({ data: input, context }) => {
    const ctx = context as Context;
    const access = await accessFor(ctx);
    const existing = input.id ? (await ctx.supabase.from("operations_items").select("*").eq("id", input.id).maybeSingle()).data : null;
    if (input.id && !existing) throw new Error("Record unavailable or not assigned to you.");
    const previous = (existing?.data ?? {}) as WorkspaceValues;
    if (!access.owner && !previous) throw new Error("Management assignment is required.");
    const now = new Date().toISOString();
    const status = text(input.data.status, 30);
    if (!operationsStatuses.includes(status)) throw new Error("Select a valid status.");
    const note = text(input.data.note, 1500);
    let record: WorkspaceValues;
    let isPrivate = existing?.private ?? true;
    if (access.owner) {
      record = { ...previous };
      for (const [key, max] of Object.entries({ title: 180, department: 70, kind: 40, workflow: 50, assignee: 90, assigneeEmail: 200, due: 10, priority: 15, issue: 90, client: 80, round: 20, summary: 2200, managementNotes: 3000 })) {
        record[key] = text(input.data[key], max);
      }
      record.assigneeEmail = text(record.assigneeEmail, 200).toLowerCase();
      if (!record.title || !operationsDepartments.includes(String(record.department)) || !operationsKinds.includes(String(record.kind)) ||
        !operationsWorkflows.includes(String(record.workflow)) || !operationsPriorities.includes(String(record.priority))) {
        throw new Error("Check the title, department, category, workflow and urgency.");
      }
      isPrivate = input.data.private !== false || record.kind === "Corrective actions" || record.workflow === "COMMAS" ||
        /\b(?:payroll|payment|pricing|revenue|refunds?|invoice|billing|salary|wages?)\b|\$\s*\d/i.test([record.title, record.summary, record.issue, record.client].join(" "));
      if (!isPrivate && (!record.assignee || !record.assigneeEmail)) throw new Error("Add an owner and sign-in email for an employee handoff.");
      if (!isPrivate) {
        const { data: member } = await ctx.supabase.from("operations_access").select("departments").eq("email", String(record.assigneeEmail)).maybeSingle();
        if (!member?.departments.includes(String(record.department))) throw new Error("Grant the assignee access to this department first.");
      }
      record.createdAt ??= now;
      record.createdBy ??= emailFrom(ctx);
      record.history ??= [];
    } else {
      if (!access.blocked && existing && previous.status !== status && !note) throw new Error("Add a follow-up note when changing status.");
      record = previous;
    }
    record.status = status;
    record.updatedAt = now;
    const history = Array.isArray(record.history) ? record.history : [];
    if (note || previous.status !== status) record.history = [...history, { at: now, by: emailFrom(ctx), status, note }];
    const result = existing
      ? await ctx.supabase.from("operations_items").update({ data: record as NonNullable<Json>, private: isPrivate, version: existing.version + 1, updated_at: now }).eq("id", existing.id).eq("version", input.version ?? existing.version).select("id")
      : await ctx.supabase.from("operations_items").insert({ data: record as NonNullable<Json>, private: isPrivate }).select("id");
    if (result.error) throw new Error(result.error.message);
    if (!result.data?.length) throw new Error("Someone updated this record. Refresh and try again.");
    return { ok: true };
  });
