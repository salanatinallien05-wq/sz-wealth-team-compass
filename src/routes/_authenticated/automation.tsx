import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/automation")({
  head: () => workspaceHead("Automations", "Track SZ Wealth automations, verification dates, owners, failures and follow-up actions."),
  component: () => <RecordsPage section="automation" />,
});
