"use client";

import { useEffect, useId, useState } from "react";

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
    mutationPending,
  } = useWorkspaceContext();
  const selectId = useId();
  const activeWorkspaces = workspaces.filter((workspace) => workspace.is_active);
  const selectedId = selectedWorkspace?.id ?? routeWorkspaceId ?? "";
  const [candidateWorkspaceId, setCandidateWorkspaceId] = useState(selectedId);

  useEffect(() => {
    setCandidateWorkspaceId(selectedId);
  }, [selectedId]);

  const canSwitch =
    status === "ready" &&
    !mutationPending &&
    candidateWorkspaceId !== selectedId &&
    activeWorkspaces.some((workspace) => workspace.id === candidateWorkspaceId);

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
        value={candidateWorkspaceId}
        disabled={status === "loading" || activeWorkspaces.length === 0}
        onChange={(event) => setCandidateWorkspaceId(event.target.value)}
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
      <button
        type="button"
        disabled={!canSwitch}
        onClick={() => switchWorkspace(candidateWorkspaceId)}
        className="min-h-11 shrink-0 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        Switch workspace
      </button>
    </div>
  );
}
