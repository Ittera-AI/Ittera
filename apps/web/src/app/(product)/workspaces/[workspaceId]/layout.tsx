"use client";

import { ProductShell } from "@/components/product/ProductShell";
import { useWorkspaceContext } from "@/context/WorkspaceContext";

function BoundaryMessage({
  children,
  alert = false,
  onRetry,
}: {
  children: React.ReactNode;
  alert?: boolean;
  onRetry?: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div
        className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 text-center shadow-sm"
        role={alert ? "alert" : "status"}
        aria-live={alert ? "assertive" : "polite"}
      >
        <p className="text-sm text-foreground">{children}</p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 min-h-11 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Retry
          </button>
        ) : null}
      </div>
    </main>
  );
}

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { status, retry } = useWorkspaceContext();

  if (status === "loading" || status === "idle") {
    return <BoundaryMessage>Checking workspace access…</BoundaryMessage>;
  }
  if (status === "empty") {
    return (
      <BoundaryMessage alert>
        No workspace access. Your account is not assigned to an active workspace.
      </BoundaryMessage>
    );
  }
  if (status === "forbidden") {
    return <BoundaryMessage alert>You don&apos;t have access to this workspace.</BoundaryMessage>;
  }
  if (status === "not-found") {
    return (
      <BoundaryMessage alert>
        This workspace could not be found or is not available to your account.
      </BoundaryMessage>
    );
  }
  if (status === "unavailable") {
    return <BoundaryMessage alert>Workspace access could not be verified.</BoundaryMessage>;
  }
  if (status === "error") {
    return (
      <BoundaryMessage alert onRetry={retry}>
        Workspace access could not be checked. Retry.
      </BoundaryMessage>
    );
  }

  return <ProductShell>{children}</ProductShell>;
}
