"use client";

import { useId } from "react";

import { useWorkspaceContext } from "@/context/WorkspaceContext";
import { cn } from "@/lib/utils";

interface WorkspaceSwitcherProps {
  compact?: boolean;
}

export function WorkspaceSwitcher({ compact = false }: WorkspaceSwitcherProps) {
  const {
    status,
    workspaces,
    selectedWorkspace,
    routeWorkspaceId,
    switchWorkspace,
    switcherRef,
  } = useWorkspaceContext();
  const selectId = useId();
  const activeWorkspaces = workspaces.filter((workspace) => workspace.is_active);
  const selectedId = selectedWorkspace?.id ?? routeWorkspaceId ?? "";

  return (
    <div className={cn("flex min-w-0 items-center gap-3", compact ? "w-auto" : "w-full")}>
      <label
        htmlFor={selectId}
        className={cn(
          "shrink-0 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground",
          compact ? "sr-only" : "",
        )}
      >
        Workspace
      </label>
      <select
        ref={switcherRef}
        id={selectId}
        aria-label="Workspace"
        value={selectedId}
        disabled={status === "loading" || activeWorkspaces.length === 0}
        onChange={(event) => switchWorkspace(event.target.value)}
        className={cn(
          "min-h-11 min-w-0 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground shadow-sm outline-none transition-colors",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
          compact ? "max-w-44" : "w-full max-w-72",
        )}
      >
        {selectedId && !activeWorkspaces.some((workspace) => workspace.id === selectedId) ? (
          <option value={selectedId}>Current workspace</option>
        ) : null}
        {activeWorkspaces.map((workspace) => (
          <option key={workspace.id} value={workspace.id}>
            {workspace.client_name || workspace.name}
          </option>
        ))}
      </select>
    </div>
  );
}
