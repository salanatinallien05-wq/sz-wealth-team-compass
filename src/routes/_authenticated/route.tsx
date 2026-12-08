import { createFileRoute, redirect } from "@tanstack/react-router";

import { CommandShell } from "@/components/command-center";
import { supabase } from "@/integrations/supabase/client";
import { workspaceQueryOptions } from "@/lib/workspace-query";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(workspaceQueryOptions),
  component: CommandShell,
});
