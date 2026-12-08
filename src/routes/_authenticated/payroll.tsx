import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/payroll")({
  head: () => workspaceHead("Payroll invoices", "Review owner-only payroll drafts, completed hours, approved pay amounts and payment status."),
  component: () => <RecordsPage section="payroll" />,
});
