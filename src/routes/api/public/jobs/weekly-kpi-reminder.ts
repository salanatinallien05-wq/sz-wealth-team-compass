import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { reportingWeek, weeklyKpiReminderDue } from "@/lib/workspace-types";

export const Route = createFileRoute("/api/public/jobs/weekly-kpi-reminder")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const body = await request.json() as { job?: unknown };
        if (body.job !== "weekly-kpi-reminder") return Response.json({ error: "Invalid job" }, { status: 400 });
        if (!weeklyKpiReminderDue()) return Response.json({ success: true, skipped: true });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const ending = reportingWeek().ending;
        const [{ data: profiles, error: profileError }, { data: reports, error: reportError }] = await Promise.all([
          supabaseAdmin.from("profiles").select("user_id").eq("active", true).not("user_id", "is", null),
          supabaseAdmin.from("weekly_kpis").select("user_id").eq("week_ending", ending),
        ]);
        if (profileError || reportError) return Response.json({ error: "Reminder lookup failed" }, { status: 500 });
        const submitted = new Set((reports ?? []).map((report) => report.user_id));
        const rows = (profiles ?? []).filter((profile) => profile.user_id && !submitted.has(profile.user_id)).map((profile) => ({
          user_id: profile.user_id!, kind: "weekly-kpi", title: "Weekly KPI due",
          body: `Submit your weekly KPI report for week ending ${ending}. The company deadline is Friday at 6 p.m. Eastern.`,
          href: "/kpis", dedupe_key: `weekly-kpi:${profile.user_id}:${ending}`,
        }));
        if (rows.length) {
          const { error } = await supabaseAdmin.from("notifications").upsert(rows, { onConflict: "dedupe_key", ignoreDuplicates: true });
          if (error) return Response.json({ error: "Reminder delivery failed" }, { status: 500 });
        }
        return Response.json({ success: true, reminders: rows.length });
      },
    },
  },
});
