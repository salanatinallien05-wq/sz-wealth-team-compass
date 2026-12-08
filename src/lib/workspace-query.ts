import { queryOptions } from "@tanstack/react-query";

import { getWorkspace } from "@/lib/workspace.functions";
import type { WorkspaceData } from "@/lib/workspace-types";

export const workspaceQueryOptions = queryOptions({
  queryKey: ["sz-workspace"],
  queryFn: async (): Promise<WorkspaceData> => getWorkspace(),
  staleTime: 15_000,
});
