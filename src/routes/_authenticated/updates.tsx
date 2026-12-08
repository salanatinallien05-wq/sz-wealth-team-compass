import { createFileRoute } from "@tanstack/react-router";
import { MessagesPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/updates")({
  head: () => workspaceHead("Team Updates", "Share SZ Wealth announcements, client handoffs and operational updates by channel."),
  component: MessagesPage,
});
