import { createFileRoute } from "@tanstack/react-router";
import { OperationsPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/operations-hub")({
  head: () => workspaceHead("Operations Hub", "Turn SZ Wealth team updates into assigned follow-ups, department access and verified workflow improvements."),
  component: OperationsPage,
});
