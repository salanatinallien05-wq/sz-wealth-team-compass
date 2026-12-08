import { createFileRoute } from "@tanstack/react-router";
import { MyDashboardPage } from "@/components/employee-portal";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/my")({
  head: () => workspaceHead("My dashboard", "View your SZ Wealth role, weekly schedule, hours, shifts and KPI reporting history."),
  component: MyDashboardPage,
});
