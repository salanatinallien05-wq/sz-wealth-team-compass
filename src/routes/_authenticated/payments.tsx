import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/payments")({
  head: () => workspaceHead("Billing & payments", "Reconcile COMMAS and Skool transactions in the owner-only SZ Wealth payment ledger."),
  component: () => <RecordsPage section="payments" />,
});
