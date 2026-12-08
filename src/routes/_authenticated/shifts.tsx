import { createFileRoute } from "@tanstack/react-router";
import { ShiftsPage } from "@/components/employee-portal";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/shifts")({
  head: () => workspaceHead("Time clock", "Clock in and out, submit daily KPI reports and review SZ Wealth shift history."),
  component: ShiftsPage,
});
