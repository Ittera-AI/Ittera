"use client";

import { FilePlus2, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ChannelPreview } from "@/components/content/ChannelPreview";
import { ContentEditorDialog } from "@/components/content/ContentEditorDialog";
import { RevisionLedger } from "@/components/content/RevisionLedger";
import { useWorkspaceContext } from "@/context/WorkspaceContext";
import type { ApiError } from "@/lib/api";
import type { ContentRevision } from "@/services/canonical-content.service";
import {
  useContentStore,
  type ContentEditorDescriptor,
} from "@/stores/content.store";

const detailDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: "long",
  timeStyle: "short",
});

function contentErrorCopy(status: number) {
  if (status === 0) return "The API could not be reached. Check your connection and retry.";
  if (status === 403) return "You don’t have permission to view content in this workspace.";
  if (status === 404) return "This content could not be found in the current workspace.";
  return "Content could not be loaded. Retry.";
}

function mutationErrorCopy(error: ApiError, operation: "create" | "revise") {
  if (error.status === 0) return "The API could not be reached. Check your connection and retry.";
  if (error.status === 403 || error.status === 404) return contentErrorCopy(error.status);
  return operation === "create"
    ? "Content could not be created. Your text is still here. Retry."
    : "Revision could not be saved. Your text is still here. Retry.";
}

function canonicalBodyServerError(error: ApiError | null) {
  if (error?.status !== 422) return null;
  const detail = error.detail.trim();
  return detail.startsWith("Content body ") && detail.length <= 160
    ? detail
    : "Content body is invalid. Review it and retry.";
}

export function CanonicalContentWorkspace() {
  const { authorizationContext, partitionDescriptor, selectedWorkspace } = useWorkspaceContext();
  const activePartitionKey = useContentStore((state) => state.activePartitionKey);
  const partition = useContentStore((state) =>
    state.activePartitionKey ? state.partitions[state.activePartitionKey] : null,
  );
  const loadContents = useContentStore((state) => state.loadContents);
  const loadContent = useContentStore((state) => state.loadContent);
  const loadRevision = useContentStore((state) => state.loadRevision);
  const loadHistory = useContentStore((state) => state.loadHistory);
  const loadRenderings = useContentStore((state) => state.loadRenderings);
  const createContent = useContentStore((state) => state.createContent);
  const reviseContent = useContentStore((state) => state.reviseContent);
  const retryConflictLoad = useContentStore((state) => state.retryConflictLoad);
  const discardStaleEdit = useContentStore((state) => state.discardStaleEdit);
  const editor = useContentStore((state) => state.editor);
  const suppressEditorFocusRestore = useContentStore(
    (state) => state.suppressEditorFocusRestore,
  );
  const editorReturnFocus = useContentStore((state) => state.editorReturnFocus);
  const openEditor = useContentStore((state) => state.openEditor);
  const updateEditorBody = useContentStore((state) => state.updateEditorBody);
  const closeEditor = useContentStore((state) => state.closeEditor);
  const [announcement, setAnnouncement] = useState("");

  const permissions = authorizationContext?.permissions ?? [];
  const canCreate = permissions.includes("content:create");
  const canEdit = permissions.includes("content:edit");

  useEffect(() => {
    if (!partitionDescriptor || !activePartitionKey) return;
    void loadContents();
  }, [activePartitionKey, loadContents, partitionDescriptor]);

  const selectSummary = async (contentId: string) => {
    if (partition?.creating || partition?.revising) return;
    await loadContent(contentId, undefined, { createRenderings: canEdit });
  };

  const selectRevision = async (
    revision: ContentRevision,
    operationDescriptor?: ContentEditorDescriptor,
  ) => {
    const current = useContentStore.getState();
    const activePartition = current.activePartitionKey
      ? current.partitions[current.activePartitionKey]
      : null;
    const selectedContentId = activePartition?.selectedContent?.content.id ?? null;
    if (revision.content_id !== selectedContentId) return;
    if (
      operationDescriptor &&
      (
        operationDescriptor.kind !== "revise" ||
        operationDescriptor.contentId !== selectedContentId ||
        operationDescriptor.workspaceId !== activePartition?.descriptor.workspaceId ||
        current.editor?.descriptor.operationId !== operationDescriptor.operationId
      )
    ) return;
    const editorFocus = operationDescriptor && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const requests: Promise<unknown>[] = [
      loadRevision(
        revision.content_id,
        revision.revision_number,
        operationDescriptor?.operationId,
      ),
    ];
    if (canEdit) {
      requests.push(loadRenderings(
        revision.content_id,
        revision.revision_number,
        operationDescriptor?.operationId,
      ));
    }
    await Promise.allSettled(requests);
    if (
      editorFocus?.isConnected &&
      useContentStore.getState().editor?.descriptor.operationId === operationDescriptor?.operationId
    ) {
      editorFocus.focus();
    }
  };

  const openCreateEditor = (trigger: HTMLButtonElement) => {
    if (!selectedWorkspace || editor) return;
    openEditor(
      {
        kind: "create",
        workspaceId: selectedWorkspace.id,
        contentId: null,
        baseRevisionNumber: null,
      },
      "",
      trigger,
    );
  };

  const openReviseEditor = (trigger: HTMLButtonElement) => {
    if (!selectedWorkspace || !partition?.selectedContent || editor) return;
    const detail = partition.selectedContent;
    const staleEdit = partition.staleEdit?.contentId === detail.content.id
      ? partition.staleEdit
      : null;
    openEditor(
      {
        kind: "revise",
        workspaceId: selectedWorkspace.id,
        contentId: detail.content.id,
        baseRevisionNumber: staleEdit?.currentRevision ?? detail.content.current_revision_number,
      },
      staleEdit?.attemptedBody ?? detail.revision.body,
      trigger,
    );
  };

  const submitCreate = async (
    body: string,
    _expectedRevision: number | null,
    descriptor: ContentEditorDescriptor,
  ) => {
    if (descriptor.kind !== "create") return false;
    await createContent(body, { createRenderings: canEdit });
    const current = useContentStore.getState();
    const result = current.activePartitionKey
      ? current.partitions[current.activePartitionKey]
      : null;
    if (
      !result ||
      result.createError ||
      !result.selectedRevision ||
      current.editor?.descriptor.operationId !== descriptor.operationId
    ) return false;
    setAnnouncement("Revision 1 created.");
    closeEditor(descriptor.operationId);
    return true;
  };

  const submitRevision = async (
    body: string,
    expectedRevision: number | null,
    descriptor: ContentEditorDescriptor,
  ) => {
    if (
      descriptor.kind !== "revise" ||
      !descriptor.contentId ||
      expectedRevision === null
    ) return false;
    const result = await reviseContent(descriptor, body, expectedRevision);
    const currentEditor = useContentStore.getState().editor;
    if (
      !result?.success ||
      result.contentId !== descriptor.contentId ||
      currentEditor?.descriptor.operationId !== descriptor.operationId
    ) return false;
    setAnnouncement(`Revision ${result.revisionNumber} saved.`);
    closeEditor(descriptor.operationId);
    return true;
  };

  const reviewLatest = () => {
    const stale = partition?.staleEdit;
    if (!stale?.latestRevision) return;
    void selectRevision(stale.latestRevision);
  };

  const retryConflict = async () => {
    await retryConflictLoad();
  };

  const discardConflict = async () => {
    await discardStaleEdit();
    return true;
  };

  const createRequestError = partition?.createError
    ? mutationErrorCopy(partition.createError, "create")
    : null;
  const createValidationError = canonicalBodyServerError(partition?.createError ?? null);
  const reviseRequestError = partition?.reviseError
    ? partition.reviseError.code === "revision_conflict"
      ? null
      : mutationErrorCopy(partition.reviseError, "revise")
    : null;
  const reviseValidationError = canonicalBodyServerError(partition?.reviseError ?? null);
  const selectedContent = partition?.selectedContent ?? null;
  const mutationPending = Boolean(partition?.creating || partition?.revising);
  const selectedRevisionCandidate = partition?.selectedRevision ?? null;
  const selectedRevision =
    selectedRevisionCandidate?.content_id === selectedContent?.content.id
      ? selectedRevisionCandidate
      : null;
  const currentRevision = selectedContent?.revision ?? null;
  const listHasMore = Boolean(partition && partition.summaries.length < partition.total);
  const historyHasMore = Boolean(partition && partition.revisions.length < partition.revisionsTotal);
  const visibleRevisions = selectedContent
    ? partition?.revisions.filter((revision) => revision.content_id === selectedContent.content.id) ?? []
    : [];
  const editorRevisionDescriptor =
    editor?.descriptor.kind === "revise" &&
    editor.descriptor.contentId &&
    editor.descriptor.workspaceId === partition?.descriptor.workspaceId
      ? editor.descriptor
      : null;
  const editorRevisionContent =
    editorRevisionDescriptor &&
    selectedContent?.content.id === editorRevisionDescriptor.contentId &&
    selectedContent.content.workspace_id === editorRevisionDescriptor.workspaceId
      ? selectedContent
      : null;
  const editorVisibleRevisions = editorRevisionContent
    ? partition?.revisions.filter(
        (revision) => revision.content_id === editorRevisionContent.content.id,
      ) ?? []
    : [];
  const editorSelectedRevision =
    editorRevisionContent &&
    selectedRevisionCandidate?.content_id === editorRevisionContent.content.id
      ? selectedRevisionCandidate
      : null;
  const selectedIsCurrent = Boolean(
    selectedRevision && selectedContent &&
      selectedRevision.revision_number === selectedContent.content.current_revision_number,
  );

  const detailHeading = useMemo(
    () => selectedRevision ? `Revision ${selectedRevision.revision_number}` : "Exact revision",
    [selectedRevision],
  );

  if (!partition) {
    return <p role="status" className="text-sm text-muted-foreground">Loading content…</p>;
  }

  return (
    <section aria-labelledby="canonical-content-heading" className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">
            {selectedWorkspace?.name}
          </p>
          <h1 id="canonical-content-heading" className="mt-2 text-3xl font-semibold tracking-[-0.045em] text-foreground text-balance sm:text-4xl">
            Canonical content
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Create exact bodies, append immutable revisions, and inspect deterministic channel previews.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void loadContents()}
            disabled={partition.listLoading}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground hover:border-[var(--bronze)] hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
          >
            <RefreshCw size={16} aria-hidden="true" />
            Refresh content
          </button>
          {canCreate ? (
            <button
              type="button"
              onClick={(event) => openCreateEditor(event.currentTarget)}
              className="min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Create content
            </button>
          ) : null}
          {canEdit && selectedContent && currentRevision ? (
            <button
              type="button"
              onClick={(event) => openReviseEditor(event.currentTarget)}
              className="min-h-11 rounded-xl border border-border bg-background px-5 text-sm font-semibold text-foreground hover:border-[var(--bronze)] hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Revise content
            </button>
          ) : null}
        </div>
      </div>

      <ContentEditorDialog
        editor={editor}
        busy={Boolean(partition.creating || partition.revising)}
        requestError={editor?.descriptor.kind === "create" ? createRequestError : reviseRequestError}
        requestValidationError={
          editor?.descriptor.kind === "create" ? createValidationError : reviseValidationError
        }
        staleEdit={editorRevisionDescriptor ? partition.staleEdit : null}
        revisionHistoryAvailable={Boolean(editorRevisionContent)}
        revisions={editorVisibleRevisions}
        selectedRevision={editorSelectedRevision}
        currentRevisionNumber={
          editorRevisionContent?.content.current_revision_number ??
          editorRevisionDescriptor?.baseRevisionNumber ??
          null
        }
        historyLoading={Boolean(editorRevisionContent && partition.historyLoading)}
        historyError={Boolean(editorRevisionContent && partition.historyError)}
        historyHasMore={Boolean(editorRevisionContent && historyHasMore)}
        suppressFocusRestore={suppressEditorFocusRestore}
        returnFocus={editorReturnFocus}
        onBodyChange={updateEditorBody}
        onClose={closeEditor}
        onSubmit={editor?.descriptor.kind === "create" ? submitCreate : submitRevision}
        onSelectRevision={(revision) => {
          if (editorRevisionDescriptor) {
            void selectRevision(revision, editorRevisionDescriptor);
          }
        }}
        onLoadMoreHistory={() => {
          if (editorRevisionContent && editorRevisionDescriptor) {
            void loadHistory(editorRevisionContent.content.id, {
              append: true,
              editorOperationId: editorRevisionDescriptor.operationId,
            });
          }
        }}
        onRetryHistory={() => {
          if (editorRevisionContent && editorRevisionDescriptor) {
            void loadHistory(editorRevisionContent.content.id, {
              editorOperationId: editorRevisionDescriptor.operationId,
            });
          }
        }}
        onReviewLatest={reviewLatest}
        onRetryConflict={retryConflict}
        onDiscardConflict={discardConflict}
      />

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
      {partition.listLoading && partition.summaries.length > 0 ? (
        <p className="text-sm text-muted-foreground" role="status">Refreshing content…</p>
      ) : null}

      {partition.listLoading && partition.summaries.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8" role="status">
          <p className="text-sm text-muted-foreground">Loading content…</p>
        </div>
      ) : null}

      {partition.listError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6" role="alert">
          <p className="font-medium text-destructive">{contentErrorCopy(partition.listError.status)}</p>
          {partition.listError.status !== 403 && partition.listError.status !== 404 ? (
            <button type="button" onClick={() => void loadContents()} className="mt-4 min-h-11 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
              Retry
            </button>
          ) : null}
        </div>
      ) : null}

      {!partition.listLoading && !partition.listError && partition.summaries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--bronze)]/50 bg-card p-8 text-center">
          <FilePlus2 className="mx-auto text-[var(--bronze)]" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-semibold tracking-[-0.025em] text-foreground">No canonical content yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Create revision 1 to start an immutable history.
          </p>
          {!canCreate ? <p className="mt-4 text-sm text-muted-foreground">You don’t have permission to create content in this workspace.</p> : null}
        </div>
      ) : null}

      {partition.summaries.length > 0 ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(15rem,0.78fr)_minmax(0,1.5fr)_minmax(16rem,0.9fr)]">
          <section aria-labelledby="content-list-heading" className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <h2 id="content-list-heading" className="text-lg font-semibold tracking-[-0.025em]">Content</h2>
              <span className="text-xs tabular-nums text-muted-foreground">{partition.total.toLocaleString()} total</span>
            </div>
            <ul className="mt-4 space-y-2">
              {partition.summaries.map((summary, index) => {
                const selected = summary.id === selectedContent?.content.id;
                return (
                  <li key={summary.id}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      aria-disabled={mutationPending}
                      disabled={mutationPending}
                      onClick={() => void selectSummary(summary.id)}
                      className={`min-h-11 w-full rounded-xl border p-3 text-left transition-[border-color,background-color] hover:border-[var(--bronze)]/60 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none ${selected ? "border-[var(--bronze)] bg-accent/50" : "border-transparent"}`}
                    >
                      <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Content {index + 1} · Revision {summary.current_revision_number}</span>
                      <span className="mt-1 block overflow-hidden break-words text-sm font-medium leading-5 text-foreground [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:3]">{summary.current_body_excerpt}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {listHasMore ? (
              <button type="button" disabled={partition.listLoading} onClick={() => void loadContents({ append: true })} className="mt-4 min-h-11 w-full rounded-lg border border-border bg-background px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60">
                {partition.listLoading ? "Loading…" : "Load more"}
              </button>
            ) : null}
          </section>

          <section aria-labelledby="revision-detail-heading" className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            {!selectedRevision && !partition.detailLoading ? (
              <div className="flex min-h-64 items-center justify-center text-center">
                <div>
                  <h2 id="revision-detail-heading" className="text-xl font-semibold tracking-[-0.025em]">Choose content to inspect</h2>
                  <p className="mt-2 text-sm text-muted-foreground">The exact body, immutable history, and both previews will load together.</p>
                </div>
              </div>
            ) : null}
            {partition.detailLoading && !selectedRevision ? <p role="status" className="text-sm text-muted-foreground">Loading exact revision…</p> : null}
            {partition.detailError ? (
              <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
                <p className="text-sm text-destructive">{contentErrorCopy(partition.detailError.status)}</p>
                {selectedContent && partition.detailError.status !== 403 && partition.detailError.status !== 404 ? (
                  <button type="button" onClick={() => void loadContent(selectedContent.content.id)} className="mt-3 min-h-11 rounded-lg border border-border bg-background px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">Retry detail</button>
                ) : null}
              </div>
            ) : null}
            {selectedRevision ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bronze)]">Exact body</p>
                    <h2 id="revision-detail-heading" className="mt-1 text-2xl font-semibold tracking-[-0.035em] text-foreground">{detailHeading}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Saved {detailDate.format(new Date(selectedRevision.created_at))} · {selectedRevision.body_character_count.toLocaleString()} characters
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-border bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                      {selectedIsCurrent ? "Current revision" : "Historical revision"}
                    </span>
                  </div>
                </div>
                <div className="mt-5 max-h-[32rem] overflow-auto rounded-xl border border-border bg-background p-5">
                  <p className="whitespace-pre-wrap break-words text-[15px] leading-7 text-foreground">{selectedRevision.body}</p>
                </div>
                {partition.detailLoading ? <p className="mt-3 text-sm text-muted-foreground" role="status">Loading exact revision…</p> : null}
              </>
            ) : null}
          </section>

          {selectedContent ? (
            <RevisionLedger
              revisions={visibleRevisions}
              selectedRevisionNumber={selectedRevision?.revision_number ?? null}
              currentRevisionNumber={selectedContent.content.current_revision_number}
              loading={partition.historyLoading}
              error={Boolean(partition.historyError)}
              hasMore={historyHasMore}
              preserveFocus={Boolean(editor)}
              onSelect={(revision) => void selectRevision(revision)}
              onLoadMore={() => void loadHistory(selectedContent.content.id, { append: true })}
              onRetry={() => void loadHistory(selectedContent.content.id)}
            />
          ) : null}
        </div>
      ) : null}

      {selectedRevision && selectedContent ? (
        <section aria-labelledby="channel-previews-heading">
          <div className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--olive)]">Independent outputs</p>
            <h2 id="channel-previews-heading" className="mt-1 text-xl font-semibold tracking-[-0.025em]">Channel previews</h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {(["x", "linkedin"] as const).map((channel) => {
              const rendering = partition.renderings[channel];
              const matchesSelection =
                rendering?.content_id === selectedContent.content.id &&
                rendering.revision_number === selectedRevision.revision_number;
              return (
                <ChannelPreview
                  key={channel}
                  channel={channel}
                  rendering={matchesSelection ? rendering : null}
                  error={partition.channelErrors[channel]}
                  loading={partition.channelLoading[channel]}
                  creationForbidden={!canEdit}
                  onRetry={() => void loadRenderings(selectedContent.content.id, selectedRevision.revision_number)}
                />
              );
            })}
          </div>
        </section>
      ) : null}
    </section>
  );
}
