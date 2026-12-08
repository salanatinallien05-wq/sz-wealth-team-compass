import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => workspaceHead("Command overview", "Manage SZ Wealth client delivery, team ownership, operations and recurring revenue from one shared workspace."),
  component: DashboardPage,
});
