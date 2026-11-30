import { create } from "zustand";

import { ApiError } from "@/lib/api";
import { canonicalContentExcerpt } from "@/lib/canonical-content-body";
import { registerAuthBoundStateResetter } from "@/lib/auth-bound-state";
import {
  canonicalContentService,
  type ChannelRendering,
  type ContentChannel,
  type ContentDetail,
  type ContentList,
  type ContentRevision,
  type ContentSnapshot,
} from "@/services/canonical-content.service";

export type ContentPartitionDescriptor = {
  principalId: string;
  principalGeneration: number;
  workspaceId: string;
  requestGeneration: number;
};

type ChannelMap<T> = Record<ContentChannel, T>;

export type StaleEdit = {
  contentId: string;
  attemptedBody: string;
  expectedRevision: number;
  currentRevision: number;
  latestRevision: ContentRevision | null;
};

export type ContentPartition = {
  descriptor: ContentPartitionDescriptor;
  summaries: ContentList["items"];
  total: number;
  limit: number;
  offset: number;
  selectedContentId: string | null;
  selectedRevisionNumber: number | null;
  selectedContent: ContentDetail | null;
  selectedRevision: ContentRevision | null;
  revisions: ContentRevision[];
  revisionsTotal: number;
  revisionsOffset: number;
  renderings: ChannelMap<ChannelRendering | null>;
  snapshots: ChannelMap<ContentSnapshot | null>;
  channelErrors: ChannelMap<ApiError | null>;
  channelLoading: ChannelMap<boolean>;
  listLoading: boolean;
  detailLoading: boolean;
  historyLoading: boolean;
  creating: boolean;
  revising: boolean;
  listError: ApiError | null;
  detailError: ApiError | null;
  historyError: ApiError | null;
  createError: ApiError | null;
  reviseError: ApiError | null;
  staleEdit: StaleEdit | null;
};

export type ReviseContentResult =
  | {
      success: true;
      contentId: string;
      revisionNumber: number;
      error: null;
    }
  | {
      success: false;
      contentId: string;
      revisionNumber: null;
      error: ApiError;
    };

type ContentStore = {
  partitions: Record<string, ContentPartition>;
  activePartitionKey: string | null;
  activeRequestGeneration: number;
  activatePartition: (descriptor: ContentPartitionDescriptor) => string;
  deactivateActivePartition: () => void;
  clearAuth: () => void;
  loadContents: (options?: { append?: boolean; limit?: number }) => Promise<void>;
  loadContent: (contentId: string, revisionNumber?: number) => Promise<void>;
  loadRevision: (contentId: string, revisionNumber: number) => Promise<void>;
  loadHistory: (contentId: string, options?: { append?: boolean; limit?: number }) => Promise<void>;
  loadRenderings: (contentId: string, revisionNumber: number) => Promise<void>;
  loadWorkspaceView: (contentId: string, revisionNumber: number) => Promise<void>;
  loadSnapshot: (contentId: string, revisionNumber: number, channel: ContentChannel) => Promise<void>;
  createContent: (body: string) => Promise<void>;
  reviseContent: (
    contentId: string,
    body: string,
    expectedRevision: number,
  ) => Promise<ReviseContentResult | null>;
  prepareConflictRetry: () => number | null;
  clearStaleEdit: () => void;
};

const controllers = new Map<string, AbortController>();
let generationCounter = 0;

export function contentPartitionKey(descriptor: ContentPartitionDescriptor) {
  return `${descriptor.principalGeneration}:${descriptor.principalId}:${descriptor.workspaceId}`;
}

function emptyChannels<T>(value: T): ChannelMap<T> {
  return { x: value, linkedin: value };
}

function createPartition(descriptor: ContentPartitionDescriptor): ContentPartition {
  return {
    descriptor,
    summaries: [],
    total: 0,
    limit: 50,
    offset: 0,
    selectedContentId: null,
    selectedRevisionNumber: null,
    selectedContent: null,
    selectedRevision: null,
    revisions: [],
    revisionsTotal: 0,
    revisionsOffset: 0,
    renderings: emptyChannels(null),
    snapshots: emptyChannels(null),
    channelErrors: emptyChannels(null),
    channelLoading: emptyChannels(false),
    listLoading: false,
    detailLoading: false,
    historyLoading: false,
    creating: false,
    revising: false,
    listError: null,
    detailError: null,
    historyError: null,
    createError: null,
    reviseError: null,
    staleEdit: null,
  };
}

function settlePartition(
  partition: ContentPartition,
  descriptor: ContentPartitionDescriptor,
): ContentPartition {
  return {
    ...partition,
    descriptor,
    listLoading: false,
    detailLoading: false,
    historyLoading: false,
    channelLoading: emptyChannels(false),
    creating: false,
    revising: false,
  };
}

function asApiError(error: unknown) {
  if (error instanceof ApiError) return error;
  const message = error instanceof Error ? error.message : "Content request failed";
  return new ApiError(message, 0);
}

function abortRequests() {
  for (const controller of controllers.values()) controller.abort();
  controllers.clear();
}

function requestController(operation: string) {
  controllers.get(operation)?.abort();
  const controller = new AbortController();
  controllers.set(operation, controller);
  return controller;
}

function releaseController(operation: string, controller: AbortController) {
  if (controllers.get(operation) === controller) controllers.delete(operation);
}

export const useContentStore = create<ContentStore>((set, get) => {
  const updatePartition = (
    key: string,
    update: (partition: ContentPartition) => ContentPartition,
  ) => {
    set((state) => {
      const partition = state.partitions[key];
      if (!partition) return state;
      return {
        partitions: {
          ...state.partitions,
          [key]: update(partition),
        },
      };
    });
  };

  const capture = () => {
    const state = get();
    const key = state.activePartitionKey;
    if (!key) return null;
    const partition = state.partitions[key];
    if (!partition) return null;
    return {
      key,
      generation: state.activeRequestGeneration,
      workspaceId: partition.descriptor.workspaceId,
    };
  };

  const isCurrent = (key: string, generation: number) => {
    const state = get();
    return state.activePartitionKey === key && state.activeRequestGeneration === generation;
  };

  const selectionIsCurrent = (
    key: string,
    generation: number,
    contentId: string,
    revisionNumber?: number | null,
  ) => {
    if (!isCurrent(key, generation)) return false;
    const partition = get().partitions[key];
    return Boolean(
      partition &&
      partition.selectedContentId === contentId &&
      (revisionNumber === undefined || partition.selectedRevisionNumber === revisionNumber),
    );
  };

  return {
    partitions: {},
    activePartitionKey: null,
    activeRequestGeneration: 0,

    activatePartition(descriptor) {
      abortRequests();
      const key = contentPartitionKey(descriptor);
      const requestGeneration = ++generationCounter;
      set((state) => ({
        activePartitionKey: key,
        activeRequestGeneration: requestGeneration,
        partitions: {
          ...state.partitions,
          [key]: state.partitions[key]
            ? settlePartition(state.partitions[key], descriptor)
            : createPartition(descriptor),
        },
      }));
      return key;
    },

    deactivateActivePartition() {
      abortRequests();
      set({ activePartitionKey: null, activeRequestGeneration: ++generationCounter });
    },

    clearAuth() {
      abortRequests();
      set({
        partitions: {},
        activePartitionKey: null,
        activeRequestGeneration: ++generationCounter,
      });
    },

    async loadContents(options = {}) {
      const scope = capture();
      if (!scope) return;
      const partition = get().partitions[scope.key];
      const append = options.append ?? false;
      const limit = options.limit ?? partition.limit;
      const offset = append ? partition.summaries.length : 0;
      const operation = `list:${scope.key}`;
      const controller = requestController(operation);

      updatePartition(scope.key, (current) => ({
        ...current,
        listLoading: true,
        listError: null,
      }));

      try {
        const result = await canonicalContentService.list(
          scope.workspaceId,
          { limit, offset },
          { signal: controller.signal },
        );
        if (!isCurrent(scope.key, scope.generation)) return;
        updatePartition(scope.key, (current) => {
          const summaries = append
            ? [...current.summaries, ...result.items.filter((item) => !current.summaries.some((existing) => existing.id === item.id))]
            : result.items;
          return {
            ...current,
            summaries,
            total: result.total,
            limit: result.limit,
            offset: result.offset,
            listLoading: false,
          };
        });
      } catch (error) {
        if (!isCurrent(scope.key, scope.generation) || controller.signal.aborted) return;
        updatePartition(scope.key, (current) => ({
          ...current,
          listLoading: false,
          listError: asApiError(error),
        }));
      } finally {
        releaseController(operation, controller);
      }
    },

    async loadContent(contentId) {
      const scope = capture();
      if (!scope) return;
      const operation = `detail:${scope.key}`;
      const controller = requestController(operation);
      updatePartition(scope.key, (current) => ({
        ...current,
        selectedContentId: contentId,
        selectedRevisionNumber: null,
        selectedContent: null,
        selectedRevision: null,
        revisions: [],
        revisionsTotal: 0,
        revisionsOffset: 0,
        renderings: emptyChannels(null),
        snapshots: emptyChannels(null),
        channelErrors: emptyChannels(null),
        channelLoading: emptyChannels(false),
        detailLoading: true,
        historyLoading: false,
        detailError: null,
        historyError: null,
        reviseError: null,
        staleEdit: null,
      }));

      try {
        const detail = await canonicalContentService.read(scope.workspaceId, contentId, {
          signal: controller.signal,
        });
        if (!selectionIsCurrent(scope.key, scope.generation, contentId, null)) return;
        if (
          detail.content.id !== contentId ||
          detail.revision.content_id !== contentId
        ) {
          updatePartition(scope.key, (current) => ({
            ...current,
            detailLoading: false,
            detailError: new ApiError("Content response did not match the requested content", 0),
          }));
          return;
        }
        updatePartition(scope.key, (current) => ({
          ...current,
          selectedContent: detail,
          selectedRevisionNumber: detail.revision.revision_number,
          selectedRevision: detail.revision,
          detailLoading: false,
          detailError: null,
        }));
        await get().loadWorkspaceView(contentId, detail.revision.revision_number);
      } catch (error) {
        if (
          !selectionIsCurrent(scope.key, scope.generation, contentId, null) ||
          controller.signal.aborted
        ) return;
        updatePartition(scope.key, (current) => ({
          ...current,
          detailLoading: false,
          detailError: asApiError(error),
        }));
      } finally {
        releaseController(operation, controller);
      }
    },

    async loadRevision(contentId, revisionNumber) {
      const scope = capture();
      if (!scope || !selectionIsCurrent(scope.key, scope.generation, contentId)) return;
      const operation = `revision:${scope.key}`;
      const controller = requestController(operation);
      updatePartition(scope.key, (current) => ({
        ...current,
        selectedRevisionNumber: revisionNumber,
        selectedRevision: null,
        renderings: emptyChannels(null),
        snapshots: emptyChannels(null),
        channelErrors: emptyChannels(null),
        channelLoading: emptyChannels(false),
        detailLoading: true,
        detailError: null,
      }));

      try {
        const revision = await canonicalContentService.readRevision(
          scope.workspaceId,
          contentId,
          revisionNumber,
          { signal: controller.signal },
        );
        if (
          !selectionIsCurrent(scope.key, scope.generation, contentId, revisionNumber) ||
          revision.content_id !== contentId ||
          revision.revision_number !== revisionNumber
        ) return;
        updatePartition(scope.key, (current) => ({
          ...current,
          selectedRevision: revision,
          detailLoading: false,
        }));
      } catch (error) {
        if (
          !selectionIsCurrent(scope.key, scope.generation, contentId, revisionNumber) ||
          controller.signal.aborted
        ) return;
        updatePartition(scope.key, (current) => ({
          ...current,
          detailLoading: false,
          detailError: asApiError(error),
        }));
      } finally {
        releaseController(operation, controller);
      }
    },

    async loadHistory(contentId, options = {}) {
      const scope = capture();
      if (!scope || !selectionIsCurrent(scope.key, scope.generation, contentId)) return;
      const partition = get().partitions[scope.key];
      const append = options.append ?? false;
      const limit = options.limit ?? 50;
      const offset = append ? partition.revisions.length : 0;
      const operation = `history:${scope.key}`;
      const controller = requestController(operation);
      updatePartition(scope.key, (current) => ({
        ...current,
        revisions: append ? current.revisions : [],
        revisionsTotal: append ? current.revisionsTotal : 0,
        revisionsOffset: append ? current.revisionsOffset : 0,
        historyLoading: true,
        historyError: null,
      }));

      try {
        const result = await canonicalContentService.listRevisions(
          scope.workspaceId,
          contentId,
          { limit, offset },
          { signal: controller.signal },
        );
        if (
          !selectionIsCurrent(scope.key, scope.generation, contentId) ||
          result.items.some((revision) => revision.content_id !== contentId)
        ) return;
        updatePartition(scope.key, (current) => ({
          ...current,
          revisions: append
            ? [...current.revisions, ...result.items.filter((item) => !current.revisions.some((existing) => existing.id === item.id))]
            : result.items,
          revisionsTotal: result.total,
          revisionsOffset: result.offset,
          historyLoading: false,
        }));
      } catch (error) {
        if (
          !selectionIsCurrent(scope.key, scope.generation, contentId) ||
          controller.signal.aborted
        ) return;
        updatePartition(scope.key, (current) => ({
          ...current,
          historyLoading: false,
          historyError: asApiError(error),
        }));
      } finally {
        releaseController(operation, controller);
      }
    },

    async loadRenderings(contentId, revisionNumber) {
      const scope = capture();
      if (!scope || !selectionIsCurrent(scope.key, scope.generation, contentId, revisionNumber)) return;
      const channels: ContentChannel[] = ["x", "linkedin"];
      updatePartition(scope.key, (current) => ({
        ...current,
        renderings: emptyChannels(null),
        channelErrors: emptyChannels(null),
        channelLoading: emptyChannels(true),
      }));

      await Promise.allSettled(
        channels.map(async (channel) => {
          const operation = `render:${scope.key}:${channel}`;
          const controller = requestController(operation);
          try {
            const rendering = await canonicalContentService.render(
              scope.workspaceId,
              contentId,
              revisionNumber,
              channel,
              { signal: controller.signal },
            );
            if (
              !selectionIsCurrent(scope.key, scope.generation, contentId, revisionNumber) ||
              rendering.content_id !== contentId ||
              rendering.revision_number !== revisionNumber
            ) return;
            updatePartition(scope.key, (current) => ({
              ...current,
              renderings: { ...current.renderings, [channel]: rendering },
              channelLoading: { ...current.channelLoading, [channel]: false },
            }));
          } catch (error) {
            if (
              !selectionIsCurrent(scope.key, scope.generation, contentId, revisionNumber) ||
              controller.signal.aborted
            ) return;
            updatePartition(scope.key, (current) => ({
              ...current,
              channelErrors: { ...current.channelErrors, [channel]: asApiError(error) },
              channelLoading: { ...current.channelLoading, [channel]: false },
            }));
          } finally {
            releaseController(operation, controller);
          }
        }),
      );
    },

    async loadWorkspaceView(contentId, revisionNumber) {
      await Promise.allSettled([
        get().loadHistory(contentId),
        get().loadRenderings(contentId, revisionNumber),
      ]);
    },

    async loadSnapshot(contentId, revisionNumber, channel) {
      const scope = capture();
      if (!scope || !selectionIsCurrent(scope.key, scope.generation, contentId, revisionNumber)) return;
      const operation = `snapshot:${scope.key}:${channel}`;
      const controller = requestController(operation);
      try {
        const snapshot = await canonicalContentService.snapshot(
          scope.workspaceId,
          contentId,
          revisionNumber,
          channel,
          { signal: controller.signal },
        );
        if (
          !selectionIsCurrent(scope.key, scope.generation, contentId, revisionNumber) ||
          snapshot.content_id !== contentId ||
          snapshot.revision_number !== revisionNumber
        ) return;
        updatePartition(scope.key, (current) => ({
          ...current,
          snapshots: { ...current.snapshots, [channel]: snapshot },
        }));
      } catch (error) {
        if (
          !selectionIsCurrent(scope.key, scope.generation, contentId, revisionNumber) ||
          controller.signal.aborted
        ) return;
        updatePartition(scope.key, (current) => ({
          ...current,
          channelErrors: { ...current.channelErrors, [channel]: asApiError(error) },
        }));
      } finally {
        releaseController(operation, controller);
      }
    },

    async createContent(body) {
      const scope = capture();
      if (!scope) return;
      const selectedContentId = get().partitions[scope.key].selectedContentId;
      const selectedRevisionNumber = get().partitions[scope.key].selectedRevisionNumber;
      const operation = `create:${scope.key}`;
      const controller = requestController(operation);
      updatePartition(scope.key, (current) => ({ ...current, creating: true, createError: null }));

      try {
        const detail = await canonicalContentService.create(
          scope.workspaceId,
          { body },
          { signal: controller.signal },
        );
        if (!isCurrent(scope.key, scope.generation) || controller.signal.aborted) return;
        const summary = {
          schema_version: "content-summary.v1" as const,
          id: detail.content.id,
          workspace_id: detail.content.workspace_id,
          current_revision_number: detail.content.current_revision_number,
          current_body_excerpt: canonicalContentExcerpt(detail.revision.body),
          created_at: detail.content.created_at,
          updated_at: detail.content.updated_at,
        };
        updatePartition(scope.key, (current) => {
          const selectionUnchanged =
            current.selectedContentId === selectedContentId &&
            current.selectedRevisionNumber === selectedRevisionNumber;
          const summaries = [
            summary,
            ...current.summaries.filter((item) => item.id !== summary.id),
          ];
          const settled = {
            ...current,
            summaries,
            total: current.total + (current.summaries.some((item) => item.id === summary.id) ? 0 : 1),
            creating: false,
            createError: null,
          };
          if (!selectionUnchanged) return settled;
          return {
            ...settled,
            selectedContentId: detail.content.id,
            selectedRevisionNumber: detail.revision.revision_number,
            selectedContent: detail,
            selectedRevision: detail.revision,
            revisions: [],
            revisionsTotal: 0,
            revisionsOffset: 0,
            renderings: emptyChannels(null),
            snapshots: emptyChannels(null),
            channelErrors: emptyChannels(null),
            channelLoading: emptyChannels(false),
          };
        });
        if (
          selectionIsCurrent(
            scope.key,
            scope.generation,
            detail.content.id,
            detail.revision.revision_number,
          )
        ) {
          await get().loadWorkspaceView(detail.content.id, detail.revision.revision_number);
        }
      } catch (error) {
        if (!isCurrent(scope.key, scope.generation) || controller.signal.aborted) return;
        updatePartition(scope.key, (current) => ({
          ...current,
          creating: false,
          createError: asApiError(error),
        }));
      } finally {
        releaseController(operation, controller);
      }
    },

    async reviseContent(contentId, body, expectedRevision) {
      const scope = capture();
      if (!scope || !selectionIsCurrent(scope.key, scope.generation, contentId)) return null;
      const targetRevisionNumber = get().partitions[scope.key].selectedRevisionNumber;
      const operation = `revise:${scope.key}`;
      const controller = requestController(operation);
      updatePartition(scope.key, (current) => ({
        ...current,
        revising: true,
        reviseError: null,
        staleEdit: null,
      }));

      try {
        const detail = await canonicalContentService.appendRevision(
          scope.workspaceId,
          contentId,
          { body, expected_revision: expectedRevision },
          { signal: controller.signal },
        );
        if (!isCurrent(scope.key, scope.generation) || controller.signal.aborted) return null;
        if (
          detail.content.id !== contentId ||
          detail.revision.content_id !== contentId
        ) {
          throw new ApiError("Revision response did not match the requested content", 0);
        }
        let shouldLoadWorkspaceView = false;
        updatePartition(scope.key, (current) => {
          const existingSummary = current.summaries.find((item) => item.id === contentId);
          const summary = existingSummary
            ? {
                ...existingSummary,
                current_revision_number: detail.content.current_revision_number,
                current_body_excerpt: canonicalContentExcerpt(detail.revision.body),
                updated_at: detail.content.updated_at,
              }
            : {
                schema_version: "content-summary.v1" as const,
                id: detail.content.id,
                workspace_id: detail.content.workspace_id,
                current_revision_number: detail.content.current_revision_number,
                current_body_excerpt: canonicalContentExcerpt(detail.revision.body),
                created_at: detail.content.created_at,
                updated_at: detail.content.updated_at,
              };
          const summaries = [
            summary,
            ...current.summaries.filter((item) => item.id !== contentId),
          ];
          const selectionStillTarget =
            current.selectedContentId === contentId &&
            current.selectedRevisionNumber === targetRevisionNumber;
          if (selectionStillTarget) {
            shouldLoadWorkspaceView = true;
            return {
              ...current,
              selectedContentId: contentId,
              selectedRevisionNumber: detail.revision.revision_number,
              selectedContent: detail,
              selectedRevision: detail.revision,
              revisions: [],
              revisionsTotal: 0,
              revisionsOffset: 0,
              renderings: emptyChannels(null),
              snapshots: emptyChannels(null),
              channelErrors: emptyChannels(null),
              channelLoading: emptyChannels(false),
              revising: false,
              reviseError: null,
              summaries,
              total: current.total + (existingSummary ? 0 : 1),
            };
          }
          if (current.selectedContentId !== contentId) {
            return {
              ...current,
              revising: false,
              reviseError: null,
              summaries,
              total: current.total + (existingSummary ? 0 : 1),
            };
          }
          return {
            ...current,
            selectedContent: detail,
            revisions: [
              detail.revision,
              ...current.revisions.filter((revision) => revision.id !== detail.revision.id),
            ],
            revisionsTotal: current.revisionsTotal +
              (current.revisions.some((revision) => revision.id === detail.revision.id) ? 0 : 1),
            revising: false,
            reviseError: null,
            summaries,
            total: current.total + (existingSummary ? 0 : 1),
          };
        });
        if (
          shouldLoadWorkspaceView &&
          selectionIsCurrent(
            scope.key,
            scope.generation,
            contentId,
            detail.revision.revision_number,
          )
        ) {
          await get().loadWorkspaceView(contentId, detail.revision.revision_number);
        }
        if (!isCurrent(scope.key, scope.generation) || controller.signal.aborted) return null;
        return {
          success: true,
          contentId,
          revisionNumber: detail.revision.revision_number,
          error: null,
        };
      } catch (error) {
        if (!isCurrent(scope.key, scope.generation) || controller.signal.aborted) return null;
        const apiError = asApiError(error);
        const currentRevision =
          apiError.code === "revision_conflict" && typeof apiError.data?.current_revision === "number"
            ? apiError.data.current_revision
            : null;
        const selectedAffectedContent =
          get().partitions[scope.key]?.selectedContentId === contentId;
        updatePartition(scope.key, (current) => ({
          ...current,
          revising: false,
          reviseError: selectedAffectedContent ? apiError : null,
          staleEdit:
            selectedAffectedContent && currentRevision !== null
              ? {
                  contentId,
                  attemptedBody: body,
                  expectedRevision,
                  currentRevision,
                  latestRevision: null,
                }
              : null,
        }));

        if (currentRevision !== null && selectedAffectedContent) {
          const conflictOperation = `conflict:${scope.key}`;
          const conflictController = requestController(conflictOperation);
          try {
            const latestRevision = await canonicalContentService.readRevision(
              scope.workspaceId,
              contentId,
              currentRevision,
              { signal: conflictController.signal },
            );
            if (
              selectionIsCurrent(scope.key, scope.generation, contentId) &&
              latestRevision.content_id === contentId &&
              latestRevision.revision_number === currentRevision
            ) {
              updatePartition(scope.key, (current) => ({
                ...current,
                staleEdit: current.staleEdit?.contentId === contentId
                  ? { ...current.staleEdit, latestRevision }
                  : null,
              }));
            }
          } catch {
            // The attempted text and conflict metadata remain recoverable.
          } finally {
            releaseController(conflictOperation, conflictController);
          }
        }
        if (!isCurrent(scope.key, scope.generation) || controller.signal.aborted) return null;
        return {
          success: false,
          contentId,
          revisionNumber: null,
          error: apiError,
        };
      } finally {
        releaseController(operation, controller);
      }
    },

    prepareConflictRetry() {
      const scope = capture();
      if (!scope) return null;
      const staleEdit = get().partitions[scope.key]?.staleEdit;
      if (!staleEdit) return null;
      updatePartition(scope.key, (current) => ({
        ...current,
        staleEdit: current.staleEdit
          ? { ...current.staleEdit, expectedRevision: current.staleEdit.currentRevision }
          : null,
      }));
      return staleEdit.currentRevision;
    },

    clearStaleEdit() {
      const scope = capture();
      if (!scope) return;
      updatePartition(scope.key, (current) => ({ ...current, staleEdit: null, reviseError: null }));
    },
  };
});

registerAuthBoundStateResetter("canonical-content-store", (scope) => {
  if (scope === "auth") useContentStore.getState().clearAuth();
  else useContentStore.getState().deactivateActivePartition();
});
