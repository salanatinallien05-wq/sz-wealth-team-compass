import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/team")({
  head: () => workspaceHead("Team & roles", "Review SZ Wealth team assignments, role ownership and roster verification."),
  component: () => <RecordsPage section="team" />,
});
