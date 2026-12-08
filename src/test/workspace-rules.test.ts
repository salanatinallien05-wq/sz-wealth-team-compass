import { describe, expect, it } from "vitest";

import { expectedWeeklyHours, isFinanceRecord, payrollWeek, reportingWeek, sectionConfigs } from "@/lib/workspace-types";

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
});
