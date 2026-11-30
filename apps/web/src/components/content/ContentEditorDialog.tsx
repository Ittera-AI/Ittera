"use client";

import { useEffect, useId, useRef, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { normalizeAndValidateCanonicalBody } from "@/lib/canonical-content-body";
import type { StaleEdit } from "@/stores/content.store";

export function ContentEditorDialog({
  mode,
  initialBody,
  busy,
  requestError,
  requestValidationError,
  staleEdit,
  onSubmit,
  onReviewLatest,
  onRetryConflict,
}: {
  mode: "create" | "revise";
  initialBody: string;
  busy: boolean;
  requestError: string | null;
  requestValidationError: string | null;
  staleEdit: StaleEdit | null;
  onSubmit: (body: string) => Promise<boolean>;
  onReviewLatest: () => void;
  onRetryConflict: () => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState(initialBody);
  const [validationError, setValidationError] = useState<string | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const helpId = useId();
  const errorId = useId();
  const isCreate = mode === "create";
  const bodyValidation = normalizeAndValidateCanonicalBody(body);

  useEffect(() => {
    if (!open) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (body === initialBody) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [body, initialBody, open]);

  useEffect(() => {
    if (!validationError && !requestValidationError) return;
    const frame = requestAnimationFrame(() => textAreaRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [requestValidationError, validationError]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setBody(staleEdit?.attemptedBody ?? initialBody);
      setValidationError(null);
    }
  };

  const validate = () => {
    if (bodyValidation.error) {
      setValidationError(bodyValidation.error);
      return false;
    }
    setValidationError(null);
    return true;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    if (await onSubmit(bodyValidation.normalizedBody)) setOpen(false);
  };

  const retryConflict = async () => {
    if (await onRetryConflict()) setOpen(false);
  };

  const visibleError = validationError ?? requestValidationError ?? (staleEdit ? null : requestError);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <button
            type="button"
            className={isCreate
              ? "min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              : "min-h-11 rounded-xl border border-border bg-background px-5 text-sm font-semibold text-foreground hover:border-[var(--bronze)] hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"}
          />
        }
      >
        {isCreate ? "Create content" : "Revise content"}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto overscroll-contain sm:max-w-2xl motion-reduce:animate-none motion-reduce:duration-0">
        <form onSubmit={submit} aria-busy={busy}>
          <p className="sr-only" role="status" aria-live="polite">
            {busy ? "Saving content… You can close this dialog while saving continues." : ""}
          </p>
          <DialogHeader className="pr-10">
            <DialogTitle className="text-xl tracking-[-0.025em]">{isCreate ? "Create canonical content" : "Save a new revision"}</DialogTitle>
            <DialogDescription id={helpId}>
              Saving creates a new immutable revision; earlier revisions stay unchanged.
            </DialogDescription>
          </DialogHeader>

          {staleEdit ? (
            <div className="mt-5" role="alert" aria-live="assertive">
              <p className="font-semibold text-destructive">A newer revision was saved while you were editing. Your text is still here.</p>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <section aria-labelledby="attempted-body-heading" className="min-w-0 rounded-xl border border-[var(--bronze)]/50 bg-accent/30 p-4">
                  <h3 id="attempted-body-heading" className="text-sm font-semibold">Your text</h3>
                  <p className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-sm leading-6">{staleEdit.attemptedBody}</p>
                </section>
                <section aria-labelledby="latest-body-heading" className="min-w-0 rounded-xl border border-border bg-muted/50 p-4">
                  <h3 id="latest-body-heading" className="text-sm font-semibold">Latest revision {staleEdit.currentRevision}</h3>
                  <p className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-sm leading-6">{staleEdit.latestRevision?.body ?? "Loading latest revision…"}</p>
                </section>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={onReviewLatest} disabled={!staleEdit.latestRevision} className="min-h-11 rounded-lg border border-border bg-background px-4 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60">
                  Review latest revision
                </button>
                <button type="button" onClick={() => void retryConflict()} disabled={busy || !staleEdit.latestRevision} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60">
                  {busy ? "Saving…" : `Retry as revision ${staleEdit.currentRevision + 1}`}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <label htmlFor={`${helpId}-body`} className="text-sm font-semibold text-foreground">Canonical body</label>
              <textarea
                ref={textAreaRef}
                id={`${helpId}-body`}
                name="canonical-body"
                autoComplete="off"
                rows={12}
                value={body}
                aria-invalid={visibleError ? "true" : undefined}
                aria-describedby={`${helpId}${visibleError ? ` ${errorId}` : ""}`}
                onChange={(event) => setBody(event.target.value)}
                className="mt-2 w-full resize-y rounded-xl border border-input bg-background px-4 py-3 text-sm leading-6 text-foreground shadow-inner outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
                placeholder="Write the exact body for this content…"
              />
              <div className="mt-2 flex items-start justify-between gap-3">
                <p className="text-xs text-muted-foreground">1–10,000 characters. Line breaks are preserved.</p>
                <p className="shrink-0 text-xs tabular-nums text-muted-foreground" aria-live="polite">{bodyValidation.characterCount.toLocaleString()} characters</p>
              </div>
              {visibleError ? <p id={errorId} className="mt-3 text-sm font-medium text-destructive" role="alert">{visibleError}</p> : null}
            </div>
          )}

          {!staleEdit ? (
            <DialogFooter className="mt-6">
              <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60">
                {busy ? "Saving…" : isCreate ? "Create revision 1" : "Save new revision"}
              </button>
            </DialogFooter>
          ) : null}
        </form>
      </DialogContent>
    </Dialog>
  );
}
