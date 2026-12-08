import { createFileRoute } from "@tanstack/react-router";
import { MessagesPage } from "@/components/command-center";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/messages")({
  head: () => workspaceHead("Messages", "Send private direct messages and view read receipts across the SZ Wealth team."),
  component: () => <MessagesPage direct />,
});
