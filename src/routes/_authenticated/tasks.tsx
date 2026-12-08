import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/tasks")({
  head: () => workspaceHead("Tasks & deadlines", "Assign SZ Wealth next actions, owners, statuses, deadlines and handoff notes."),
  component: () => <RecordsPage section="tasks" />,
});
