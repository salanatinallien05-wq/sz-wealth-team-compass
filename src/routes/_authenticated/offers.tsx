import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/offers")({
  head: () => workspaceHead("Pricing & offers", "Manage owner-only SZ Wealth pricing, promotions, leads, sales and collected revenue."),
  component: () => <RecordsPage section="offers" />,
});
