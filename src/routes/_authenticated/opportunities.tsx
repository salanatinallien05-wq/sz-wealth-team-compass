import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/opportunities")({
  head: () => workspaceHead("Revenue opportunities", "Track owner-only SZ Wealth reactivation, retention and partner opportunities through follow-up."),
  component: () => <RecordsPage section="opportunities" />,
});
