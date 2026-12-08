import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/clients")({
  head: () => workspaceHead("Client lifecycle", "Track SZ Wealth clients from welcome and intake through dispute processing, review and completion."),
  component: () => <RecordsPage section="clients" />,
});
