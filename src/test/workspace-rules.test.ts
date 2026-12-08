import { describe, expect, it } from "vitest";

import { canReviewTime, expectedWeeklyHours, isFinanceRecord, isWorkspaceBlocked, netShiftMilliseconds, payrollWeek, reportingWeek, sectionConfigs, standardWeeklyHours, weeklyKpiReminderDue } from "@/lib/workspace-types";

describe("Command Center access and schedule rules", () => {
  it("calculates 35 expected hours for five 9–5 days with a 60-minute unpaid break", () => {
    expect(expectedWeeklyHours(["Mon", "Tue", "Wed", "Thu", "Fri"], "09:00", "17:00", 60)).toBe(35);
  });

  it("keeps payroll, payments, offers and opportunities owner-only", () => {
    for (const section of ["payroll", "payments", "offers", "opportunities"]) {
      expect(sectionConfigs[section]?.ownerOnly).toBe(true);
    }
  });

  it("treats a task mentioning refunds as private financial work", () => {
    expect(isFinanceRecord("tasks", { name: "Verify partial refunds from COMMAS" })).toBe(true);
    expect(isFinanceRecord("tasks", { name: "Audit tracker approval" })).toBe(false);
  });

  it("uses the Friday KPI deadline and makes it due Friday at 6 p.m. Eastern", () => {
    expect(reportingWeek(new Date("2026-12-08T15:00:00Z"))).toEqual({ ending: "2026-12-11", due: false });
    expect(reportingWeek(new Date("2026-12-11T23:00:00Z"))).toEqual({ ending: "2026-12-11", due: true });
  });

  it("moves payroll to the next Friday after the 5 p.m. Eastern cutoff", () => {
    expect(payrollWeek(new Date("2026-12-11T22:30:00Z"))).toBe("2026-12-18");
  });

  it("uses the confirmed 40-hour team target", () => {
    expect(standardWeeklyHours).toBe(40);
  });

  it("deducts exact completed break punches from net worked time", () => {
    const shift = {
      in: "2026-12-08T14:00:00Z", out: "2026-12-08T22:00:00Z", correctedBreakMinutes: null,
      breaks: [{ id: "b1", shiftId: "s1", userId: "u1", startedAt: "2026-12-08T18:00:00Z", endedAt: "2026-12-08T19:00:00Z" }],
    };
    expect(netShiftMilliseconds(shift) / 3_600_000).toBe(7);
  });

  it("never permits self-approval and limits managers to employees", () => {
    const base = { userId: "manager", owner: false, manager: true, profiles: [
      { userId: "employee", access: "employee" }, { userId: "other-manager", access: "manager" },
    ] } as const;
    expect(canReviewTime(base, "manager")).toBe(false);
    expect(canReviewTime(base, "employee")).toBe(true);
    expect(canReviewTime(base, "other-manager")).toBe(false);
    expect(canReviewTime({ ...base, userId: "owner", owner: true }, "manager")).toBe(true);
  });

  it("blocks deactivated team members even before profiles are required for everyone", () => {
    expect(isWorkspaceBlocked(false, false, false)).toBe(true);
    expect(isWorkspaceBlocked(false, false, null)).toBe(false);
    expect(isWorkspaceBlocked(false, true, null)).toBe(true);
    expect(isWorkspaceBlocked(true, true, null)).toBe(false);
  });

  it("runs the Friday 6 p.m. Eastern KPI reminder in winter and summer", () => {
    expect(weeklyKpiReminderDue(new Date("2026-12-11T23:00:00Z"))).toBe(true);
    expect(weeklyKpiReminderDue(new Date("2026-07-10T22:00:00Z"))).toBe(true);
    expect(weeklyKpiReminderDue(new Date("2026-12-11T22:00:00Z"))).toBe(false);
  });
});
