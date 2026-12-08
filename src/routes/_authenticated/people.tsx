import { createFileRoute } from "@tanstack/react-router";
import { PeoplePage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/people")({
  head: () => workspaceHead("People & access", "Manage SZ Wealth team profiles, roles, weekly schedules, access levels and owner-only pay rates."),
  component: PeoplePage,
});
