import { createFileRoute } from "@tanstack/react-router";
import { KpisPage } from "@/components/employee-portal";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/kpis")({
  head: () => workspaceHead("Weekly KPIs", "Submit weekly results, blockers, follow-ups and next actions for the SZ Wealth team."),
  component: KpisPage,
});
