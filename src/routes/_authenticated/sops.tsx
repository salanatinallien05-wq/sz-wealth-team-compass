import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/sops")({
  head: () => workspaceHead("SOPs & workflows", "Maintain SZ Wealth standard operating procedures and complete shared workflow checklists."),
  component: () => <RecordsPage section="sops" />,
});
