"use client";

import type { ContentRevision } from "@/services/canonical-content.service";

const revisionDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function RevisionLedger({
  revisions,
  selectedRevisionNumber,
  currentRevisionNumber,
  loading,
  error,
  hasMore,
  headingId = "revision-ledger-heading",
  heading = "Revision ledger",
  preserveFocus = false,
  onSelect,
  onLoadMore,
  onRetry,
}: {
  revisions: ContentRevision[];
  selectedRevisionNumber: number | null;
  currentRevisionNumber?: number | null;
  loading: boolean;
  error: boolean;
  hasMore: boolean;
  headingId?: string;
  heading?: string;
  preserveFocus?: boolean;
  onSelect: (revision: ContentRevision) => void;
  onLoadMore: () => void;
  onRetry: () => void;
}) {
  return (
    <section aria-labelledby={headingId} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">Immutable history</p>
          <h2 id={headingId} className="mt-1 text-lg font-semibold tracking-[-0.025em] text-foreground text-balance">
            {heading}
          </h2>
        </div>
        {loading ? <span className="text-xs text-muted-foreground" role="status">Loading history…</span> : null}
      </div>

      {error ? (
        <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4" role="alert">
          <p className="text-sm text-destructive">Revision history could not be loaded.</p>
          <button type="button" onClick={onRetry} className="mt-3 min-h-11 rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
            Retry history
          </button>
        </div>
      ) : null}

      {revisions.length > 0 ? (
        <ol className="relative mt-5 space-y-2 before:absolute before:bottom-5 before:left-[21px] before:top-5 before:w-px before:bg-border">
          {revisions.map((revision) => {
            const selected = revision.revision_number === selectedRevisionNumber;
            const current = revision.revision_number === currentRevisionNumber;
            return (
              <li key={revision.id} className="relative">
                <button
                  type="button"
                  aria-pressed={selected}
                  onPointerDown={(event) => {
                    if (preserveFocus) event.preventDefault();
                  }}
                  onClick={() => onSelect(revision)}
                  className={`relative flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-[border-color,background-color,color] hover:border-[var(--bronze)]/60 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none ${selected ? "border-[var(--bronze)] bg-accent/60 text-foreground" : "border-transparent text-muted-foreground"}`}
                >
                  <span className={`relative z-10 flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${selected ? "border-[var(--bronze)] bg-[var(--bronze)] text-white" : "border-border bg-card text-muted-foreground"}`} aria-hidden="true">
                    {revision.revision_number}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">Revision {revision.revision_number}</span>
                    <span className="block text-xs text-muted-foreground">
                      {revisionDate.format(new Date(revision.created_at))} · {revision.body_character_count.toLocaleString()} characters
                    </span>
                  </span>
                  {current || selected ? (
                    <span className="ml-auto text-right text-[10px] font-semibold uppercase tracking-wider text-[var(--bronze)]">
                      {current ? "Current" : null}{current && selected ? " · " : null}{selected ? "Selected" : null}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
      ) : null}

      {hasMore ? (
        <button type="button" disabled={loading} onClick={onLoadMore} className="mt-4 min-h-11 w-full rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60">
          {loading ? "Loading…" : "Load more"}
        </button>
      ) : null}
    </section>
  );
}
