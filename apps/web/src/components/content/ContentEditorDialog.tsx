"use client";

import { useEffect, useId, useRef, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RevisionLedger } from "@/components/content/RevisionLedger";
import { normalizeAndValidateCanonicalBody } from "@/lib/canonical-content-body";
import type { ContentRevision } from "@/services/canonical-content.service";
import type {
  ContentEditorDescriptor,
  ContentEditorState,
  StaleEdit,
} from "@/stores/content.store";

export function ContentEditorDialog({
  editor,
  busy,
  requestError,
  requestValidationError,
  staleEdit,
  revisionHistoryAvailable,
  revisions,
  selectedRevision,
  currentRevisionNumber,
  historyLoading,
  historyError,
  historyHasMore,
  suppressFocusRestore,
  returnFocus,
  onBodyChange,
  onClose,
  onSubmit,
  onSelectRevision,
  onLoadMoreHistory,
  onRetryHistory,
  onReviewLatest,
  onRetryConflict,
  onDiscardConflict,
}: {
  editor: ContentEditorState | null;
  busy: boolean;
  requestError: string | null;
  requestValidationError: string | null;
  staleEdit: StaleEdit | null;
  revisionHistoryAvailable: boolean;
  revisions: ContentRevision[];
  selectedRevision: ContentRevision | null;
  currentRevisionNumber: number | null;
  historyLoading: boolean;
  historyError: boolean;
  historyHasMore: boolean;
  suppressFocusRestore: boolean;
  returnFocus: HTMLElement | null;
  onBodyChange: (operationId: string, body: string) => void;
  onClose: (operationId: string) => void;
  onSubmit: (
    body: string,
    expectedRevision: number | null,
    descriptor: ContentEditorDescriptor,
  ) => Promise<boolean>;
  onSelectRevision: (revision: ContentRevision) => void;
  onLoadMoreHistory: () => void;
  onRetryHistory: () => void;
  onReviewLatest: () => void;
  onRetryConflict: () => Promise<void>;
  onDiscardConflict: () => Promise<boolean>;
}) {
  const [validationState, setValidationState] = useState<{
    operationId: string | null;
    error: string | null;
  }>({ operationId: null, error: null });
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const helpId = useId();
  const errorId = useId();
  const revisionHistoryHeadingId = useId();

  const descriptor = editor?.descriptor ?? null;
  const body = editor?.body ?? "";
  const isCreate = descriptor?.kind === "create";
  const bodyValidation = normalizeAndValidateCanonicalBody(body);
  const validationError = validationState.operationId === descriptor?.operationId
    ? validationState.error
    : null;

  useEffect(() => {
    if (!editor) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!busy && editor.body === editor.initialBody) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [busy, editor]);

  useEffect(() => {
    if (!validationError && !requestValidationError && !requestError) return;
    const frame = requestAnimationFrame(() => textAreaRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [requestError, requestValidationError, validationError]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen || busy || !descriptor) return;
    onClose(descriptor.operationId);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!descriptor) return;
    if (bodyValidation.error) {
      setValidationState({
        operationId: descriptor.operationId,
        error: bodyValidation.error,
      });
      return;
    }
    setValidationState({ operationId: descriptor.operationId, error: null });
    const expectedRevision = staleEdit?.latestStatus === "ready"
      ? staleEdit.currentRevision
      : descriptor.baseRevisionNumber;
    await onSubmit(bodyValidation.normalizedBody, expectedRevision, descriptor);
  };

  const discardConflict = async () => {
    if (descriptor && await onDiscardConflict()) onClose(descriptor.operationId);
  };

  const visibleError = validationError ?? requestValidationError ?? requestError;
  const conflictReady = !staleEdit || staleEdit.latestStatus === "ready";

  return (
    <Dialog
      open={Boolean(editor)}
      modal="trap-focus"
      onOpenChange={handleOpenChange}
      disablePointerDismissal={busy}
    >
      <DialogContent
        finalFocus={suppressFocusRestore ? false : () => returnFocus}
        showCloseButton={Boolean(editor) && !busy}
        className="max-h-[calc(100vh-2rem)] overflow-y-auto overscroll-contain sm:max-w-2xl motion-reduce:animate-none motion-reduce:duration-0"
      >
        {editor ? (
          <form onSubmit={submit} aria-busy={busy}>
            <p className="sr-only" role="status" aria-live="polite">
              {busy ? "Saving… Keep this dialog open until the save finishes." : ""}
            </p>
            <DialogHeader className="pr-10">
              <DialogTitle className="text-xl tracking-[-0.025em]">
                {isCreate ? "Create canonical content" : "Save a new revision"}
              </DialogTitle>
              <DialogDescription id={helpId}>
                Saving creates a new immutable revision; earlier revisions stay unchanged.
              </DialogDescription>
            </DialogHeader>

            {staleEdit ? (
              <div className="mt-5" role="alert" aria-live="assertive">
                <p className="font-semibold text-destructive">
                  A newer revision was saved while you were editing. Your text is still here.
                </p>
                {staleEdit.latestStatus === "loading" ? (
                  <p className="mt-2 text-sm text-muted-foreground">Loading the latest revision…</p>
                ) : null}
                {staleEdit.latestStatus === "error" ? (
                  <div className="mt-3">
                    <p className="text-sm text-destructive">
                      The latest revision could not be loaded. Retry or discard your edit.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => void onRetryConflict()}
                        className="min-h-11 rounded-lg border border-border bg-background px-4 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        Retry latest revision
                      </button>
                      <button
                        type="button"
                        onClick={() => void discardConflict()}
                        className="min-h-11 rounded-lg border border-border bg-background px-4 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        Discard my edit
                      </button>
                    </div>
                  </div>
                ) : null}
                {staleEdit.latestStatus === "ready" && staleEdit.latestRevision ? (
                  <section aria-labelledby="latest-body-heading" className="mt-4 min-w-0 rounded-xl border border-border bg-muted/50 p-4">
                    <h3 id="latest-body-heading" className="text-sm font-semibold">
                      Latest revision {staleEdit.currentRevision}
                    </h3>
                    <p className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-words text-sm leading-6">
                      {staleEdit.latestRevision.body}
                    </p>
                    <button
                      type="button"
                      onClick={onReviewLatest}
                      className="mt-3 min-h-11 rounded-lg border border-border bg-background px-4 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      Review latest revision
                    </button>
                  </section>
                ) : null}
              </div>
            ) : null}

            <div className="mt-5">
              <label htmlFor={`${helpId}-body`} className="text-sm font-semibold text-foreground">
                Canonical body
              </label>
              <textarea
                ref={textAreaRef}
                id={`${helpId}-body`}
                name="canonical-body"
                autoComplete="off"
                rows={12}
                value={body}
                aria-invalid={visibleError ? "true" : undefined}
                aria-describedby={`${helpId}${visibleError ? ` ${errorId}` : ""}`}
                onChange={(event) => descriptor
                  ? onBodyChange(descriptor.operationId, event.target.value)
                  : undefined}
                className="mt-2 w-full resize-y rounded-xl border border-input bg-background px-4 py-3 text-sm leading-6 text-foreground shadow-inner outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
                placeholder="Write the exact body for this content…"
              />
              <div className="mt-2 flex items-start justify-between gap-3">
                <p className="text-xs text-muted-foreground">1–10,000 characters. Line breaks are preserved.</p>
                <p className="shrink-0 text-xs tabular-nums text-muted-foreground" aria-live="polite">
                  {bodyValidation.characterCount.toLocaleString()} characters
                </p>
              </div>
              {visibleError ? (
                <p id={errorId} className="mt-3 text-sm font-medium text-destructive" role="alert">
                  {visibleError}
                </p>
              ) : null}
            </div>

            {descriptor?.kind === "revise" && revisionHistoryAvailable ? (
              <div className="mt-6 space-y-4">
                <RevisionLedger
                  revisions={revisions}
                  selectedRevisionNumber={selectedRevision?.revision_number ?? null}
                  currentRevisionNumber={currentRevisionNumber}
                  loading={historyLoading}
                  error={historyError}
                  hasMore={historyHasMore}
                  headingId={revisionHistoryHeadingId}
                  heading="Review revision history"
                  preserveFocus
                  onSelect={onSelectRevision}
                  onLoadMore={onLoadMoreHistory}
                  onRetry={onRetryHistory}
                />
                {selectedRevision ? (
                  <section
                    aria-labelledby={`${revisionHistoryHeadingId}-preview`}
                    className="min-w-0 rounded-xl border border-border bg-muted/40 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 id={`${revisionHistoryHeadingId}-preview`} className="text-sm font-semibold">
                        Reviewing revision {selectedRevision.revision_number}
                      </h3>
                      <span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground">
                        {selectedRevision.revision_number === currentRevisionNumber
                          ? "Current revision"
                          : "Historical revision"}
                      </span>
                    </div>
                    <p className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
                      {selectedRevision.body}
                    </p>
                  </section>
                ) : null}
              </div>
            ) : null}

            <DialogFooter className="mt-6">
              <button
                type="submit"
                disabled={busy || !conflictReady}
                className="min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
              >
                {busy
                  ? "Saving…"
                  : staleEdit?.latestStatus === "ready"
                    ? `Save as revision ${staleEdit.currentRevision + 1}`
                    : isCreate
                      ? "Create revision 1"
                      : "Save new revision"}
              </button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
