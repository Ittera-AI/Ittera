import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import type { operations } from "@iterra/shared-types";

import type {
  AppendContentRevisionRequestContract,
  AuthorizationContextContract,
  ChannelRenderingContract,
  ChannelRenderingErrorContract,
  ConnectSessionResponseContract,
  ContentDetailContract,
  ContentListContract,
  ContentRevisionContract,
  ContentRevisionListContract,
  ContentSnapshotContract,
  CreateContentRequestContract,
  PlatformStatusContract,
  RevisionConflictContract,
  WaitlistMemberStatusContract,
  WaitlistRequestContract,
  WaitlistResponseContract,
  WaitlistStatsContract,
  WorkspaceDetailContract,
} from "@/test/fixtures/shared-contracts";
import {
  APPEND_CONTENT_REVISION_REQUEST_FIXTURE,
  AUTHORIZATION_CONTEXT_A_FIXTURE,
  AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE,
  AUTHORIZATION_CONTEXT_FIXTURE,
  AUTHORIZATION_CONTEXT_FORBIDDEN_FIXTURE,
  AUTHORIZATION_CONTEXT_INACTIVE_FIXTURE,
  AUTHORIZATION_CONTEXT_NOT_FOUND_FIXTURE,
  AUTHORIZATION_CONTEXT_UNAVAILABLE_FIXTURE,
  CHANNEL_LIMIT_ERROR_FIXTURE,
  CONNECT_SESSION_FIXTURE,
  CONTENT_B_DETAIL_FIXTURE,
  CONTENT_B_LIST_FIXTURE,
  CONTENT_B_REVISION_LIST_FIXTURE,
  CONTENT_B_REVISION_ONE_FIXTURE,
  CONTENT_B_SNAPSHOT_FIXTURE,
  CONTENT_B_X_RENDERING_FIXTURE,
  CONTENT_DETAIL_FIXTURE,
  CONTENT_LIST_FIXTURE,
  CONTENT_REVISION_LIST_FIXTURE,
  CONTENT_REVISION_ONE_FIXTURE,
  CONTENT_SNAPSHOT_FIXTURE,
  CREATE_CONTENT_B_REQUEST_FIXTURE,
  CREATE_CONTENT_REQUEST_FIXTURE,
  createWaitlistMemberStatusFixture,
  LINKEDIN_RENDERING_FIXTURE,
  PLATFORM_STATUS_FIXTURE,
  REVISION_CONFLICT_FIXTURE,
  WAITLIST_REQUEST_FIXTURE,
  WAITLIST_RESPONSE_FIXTURE,
  WAITLIST_STATS_FIXTURE,
  WORKSPACE_A_FIXTURE,
  WORKSPACE_B_FIXTURE,
  X_RENDERING_FIXTURE,
} from "@/test/fixtures/shared-contracts";

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  refreshSession: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: authMocks.getSession,
      refreshSession: authMocks.refreshSession,
      signOut: authMocks.signOut,
    },
  },
  clearStoredSupabaseSessions: vi.fn(),
}));

import { api, apiFetch, ApiError } from "@/lib/api";

beforeEach(() => {
  authMocks.getSession.mockResolvedValue({ data: { session: null } });
  authMocks.refreshSession.mockResolvedValue({ data: { session: null }, error: null });
  authMocks.signOut.mockResolvedValue({ error: null });
});

function jsonResponse(payload: unknown) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("generated shared-contract consumer", () => {
  it("keeps public methods bound to generated schemas", () => {
    expectTypeOf<Parameters<typeof api.waitlist.join>[0]>().toEqualTypeOf<WaitlistRequestContract>();
    expectTypeOf<Awaited<ReturnType<typeof api.waitlist.join>>>().toEqualTypeOf<WaitlistResponseContract>();
    expectTypeOf<Awaited<ReturnType<typeof api.waitlist.stats>>>().toEqualTypeOf<WaitlistStatsContract>();
    expectTypeOf<Awaited<ReturnType<typeof api.waitlist.myStatus>>>().toEqualTypeOf<WaitlistMemberStatusContract>();
    expectTypeOf<Awaited<ReturnType<typeof api.connect.status>>>().toEqualTypeOf<PlatformStatusContract[]>();
    expectTypeOf<Awaited<ReturnType<typeof api.connect.createSession>>>().toEqualTypeOf<ConnectSessionResponseContract>();
    expectTypeOf<
      Awaited<ReturnType<typeof api.workspace.authorizationContext>>
    >().toEqualTypeOf<AuthorizationContextContract>();
  });

  it("keeps typed structured errors while preserving legacy message and detail compatibility", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(REVISION_CONFLICT_FIXTURE), {
          status: 409,
          statusText: "Conflict",
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const error = await apiFetch("/api/v1/workspaces/workspace-a/contents/content-a/revisions", {
      method: "POST",
    }).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw error;
    expect(error.message).toBe(REVISION_CONFLICT_FIXTURE.error.message);
    expect(error.detail).toBe(REVISION_CONFLICT_FIXTURE.error.message);
    expect(error.status).toBe(409);
    expect(error.code).toBe("revision_conflict");
    expect(error.data).toEqual(REVISION_CONFLICT_FIXTURE.error);
  });

  it("accepts generated fixtures through the same API consumer used by the app", async () => {
    const memberFixture = createWaitlistMemberStatusFixture();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(WAITLIST_STATS_FIXTURE))
      .mockResolvedValueOnce(jsonResponse(memberFixture))
      .mockResolvedValueOnce(jsonResponse(WAITLIST_RESPONSE_FIXTURE))
      .mockResolvedValueOnce(jsonResponse([PLATFORM_STATUS_FIXTURE]))
      .mockResolvedValueOnce(jsonResponse(CONNECT_SESSION_FIXTURE))
      .mockResolvedValueOnce(jsonResponse(AUTHORIZATION_CONTEXT_FIXTURE));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.waitlist.stats()).resolves.toEqual(WAITLIST_STATS_FIXTURE);
    await expect(api.waitlist.myStatus()).resolves.toEqual(memberFixture);
    await expect(api.waitlist.join(WAITLIST_REQUEST_FIXTURE)).resolves.toEqual(
      WAITLIST_RESPONSE_FIXTURE,
    );
    await expect(api.connect.status()).resolves.toEqual([PLATFORM_STATUS_FIXTURE]);
    await expect(api.connect.createSession()).resolves.toEqual(CONNECT_SESSION_FIXTURE);
    await expect(
      api.workspace.authorizationContext("workspace-fixture"),
    ).resolves.toEqual(AUTHORIZATION_CONTEXT_FIXTURE);

    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      expect.stringMatching(/\/api\/v1\/waitlist$/),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(WAITLIST_REQUEST_FIXTURE),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      5,
      expect.stringMatching(/\/api\/v1\/connect\/session$/),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({}),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      6,
      expect.stringMatching(
        /\/api\/v1\/workspaces\/workspace-fixture\/authorization-context$/,
      ),
      expect.objectContaining({ method: "GET" }),
    );
  });
});

type ListContentsOperation = operations["list_contents_api_v1_workspaces__workspace_id__contents_get"];
type CreateContentOperation = operations["create_content_api_v1_workspaces__workspace_id__contents_post"];
type ReadContentOperation = operations["read_content_api_v1_workspaces__workspace_id__contents__content_id__get"];
type ListRevisionsOperation = operations["list_revisions_api_v1_workspaces__workspace_id__contents__content_id__revisions_get"];
type AppendRevisionOperation = operations["append_revision_api_v1_workspaces__workspace_id__contents__content_id__revisions_post"];
type ReadRevisionOperation = operations["read_revision_api_v1_workspaces__workspace_id__contents__content_id__revisions__revision_number__get"];
type RenderRevisionOperation = operations["render_revision_api_v1_workspaces__workspace_id__contents__content_id__revisions__revision_number__renderings__channel__post"];
type SnapshotOperation = operations["get_snapshot_api_v1_workspaces__workspace_id__contents__content_id__revisions__revision_number__renderings__channel__snapshot_get"];

describe("generated B2 Content contracts", () => {
  it("binds all eight operations to generated request and response schemas", () => {
    expectTypeOf<CreateContentOperation["requestBody"]["content"]["application/json"]>()
      .toEqualTypeOf<CreateContentRequestContract>();
    expectTypeOf<AppendRevisionOperation["requestBody"]["content"]["application/json"]>()
      .toEqualTypeOf<AppendContentRevisionRequestContract>();
    expectTypeOf<ListContentsOperation["responses"][200]["content"]["application/json"]>()
      .toEqualTypeOf<ContentListContract>();
    expectTypeOf<CreateContentOperation["responses"][201]["content"]["application/json"]>()
      .toEqualTypeOf<ContentDetailContract>();
    expectTypeOf<ReadContentOperation["responses"][200]["content"]["application/json"]>()
      .toEqualTypeOf<ContentDetailContract>();
    expectTypeOf<ListRevisionsOperation["responses"][200]["content"]["application/json"]>()
      .toEqualTypeOf<ContentRevisionListContract>();
    expectTypeOf<ReadRevisionOperation["responses"][200]["content"]["application/json"]>()
      .toEqualTypeOf<ContentRevisionContract>();
    expectTypeOf<AppendRevisionOperation["responses"][409]["content"]["application/json"]>()
      .toEqualTypeOf<RevisionConflictContract>();
    expectTypeOf<RenderRevisionOperation["responses"][200]["content"]["application/json"]>()
      .toEqualTypeOf<ChannelRenderingContract>();
    expectTypeOf<RenderRevisionOperation["responses"][422]["content"]["application/json"]>()
      .toEqualTypeOf<ChannelRenderingErrorContract>();
    expectTypeOf<SnapshotOperation["responses"][200]["content"]["application/json"]>()
      .toEqualTypeOf<ContentSnapshotContract>();
  });

  it("keeps two-workspace authorization and Content fixtures schema-safe", () => {
    expectTypeOf(WORKSPACE_A_FIXTURE).toMatchTypeOf<WorkspaceDetailContract>();
    expectTypeOf(WORKSPACE_B_FIXTURE).toMatchTypeOf<WorkspaceDetailContract>();
    expectTypeOf(AUTHORIZATION_CONTEXT_A_FIXTURE).toMatchTypeOf<AuthorizationContextContract>();
    expectTypeOf(AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE).toMatchTypeOf<AuthorizationContextContract>();
    expectTypeOf(AUTHORIZATION_CONTEXT_FORBIDDEN_FIXTURE).toMatchTypeOf<AuthorizationContextContract>();
    expectTypeOf(AUTHORIZATION_CONTEXT_UNAVAILABLE_FIXTURE).toMatchTypeOf<AuthorizationContextContract>();
    expectTypeOf(AUTHORIZATION_CONTEXT_NOT_FOUND_FIXTURE).toMatchTypeOf<AuthorizationContextContract>();
    expectTypeOf(AUTHORIZATION_CONTEXT_INACTIVE_FIXTURE).toMatchTypeOf<AuthorizationContextContract>();
    expectTypeOf(CONTENT_SNAPSHOT_FIXTURE).toMatchTypeOf<ContentSnapshotContract>();
    expectTypeOf(CONTENT_B_DETAIL_FIXTURE).toMatchTypeOf<ContentDetailContract>();
    expectTypeOf(CONTENT_B_LIST_FIXTURE).toMatchTypeOf<ContentListContract>();
    expectTypeOf(CONTENT_B_REVISION_LIST_FIXTURE).toMatchTypeOf<ContentRevisionListContract>();
    expectTypeOf(CONTENT_B_X_RENDERING_FIXTURE).toMatchTypeOf<ChannelRenderingContract>();
    expectTypeOf(CONTENT_B_SNAPSHOT_FIXTURE).toMatchTypeOf<ContentSnapshotContract>();
    expectTypeOf(REVISION_CONFLICT_FIXTURE).toMatchTypeOf<RevisionConflictContract>();
    expectTypeOf(CHANNEL_LIMIT_ERROR_FIXTURE).toMatchTypeOf<ChannelRenderingErrorContract>();

    expect(CREATE_CONTENT_REQUEST_FIXTURE.body).toBe(CONTENT_REVISION_ONE_FIXTURE.body);
    expect(APPEND_CONTENT_REVISION_REQUEST_FIXTURE.expected_revision).toBe(1);
    expect(CONTENT_DETAIL_FIXTURE.content.workspace_id).toBe(WORKSPACE_A_FIXTURE.id);
    expect(CONTENT_LIST_FIXTURE.items).toHaveLength(1);
    expect(CONTENT_REVISION_LIST_FIXTURE.items[0]).toEqual(CONTENT_REVISION_ONE_FIXTURE);
    expect(X_RENDERING_FIXTURE.channel).toBe("x");
    expect(LINKEDIN_RENDERING_FIXTURE.channel).toBe("linkedin");
    expect(CONTENT_SNAPSHOT_FIXTURE.rendering_id).toBe(X_RENDERING_FIXTURE.id);

    const workspaceBContracts = [
      CONTENT_B_DETAIL_FIXTURE,
      CONTENT_B_LIST_FIXTURE,
      CONTENT_B_REVISION_LIST_FIXTURE,
      CONTENT_B_X_RENDERING_FIXTURE,
      CONTENT_B_SNAPSHOT_FIXTURE,
    ];
    expect(CREATE_CONTENT_B_REQUEST_FIXTURE.body).toBe(CONTENT_B_REVISION_ONE_FIXTURE.body);
    expect(CONTENT_B_DETAIL_FIXTURE.content.workspace_id).toBe(WORKSPACE_B_FIXTURE.id);
    expect(CONTENT_B_LIST_FIXTURE.items[0].workspace_id).toBe(WORKSPACE_B_FIXTURE.id);
    expect(CONTENT_B_REVISION_LIST_FIXTURE.items[0].workspace_id).toBe(WORKSPACE_B_FIXTURE.id);
    expect(CONTENT_B_X_RENDERING_FIXTURE.workspace_id).toBe(WORKSPACE_B_FIXTURE.id);
    expect(CONTENT_B_SNAPSHOT_FIXTURE.workspace_id).toBe(WORKSPACE_B_FIXTURE.id);
    expect(JSON.stringify(workspaceBContracts)).not.toContain(WORKSPACE_A_FIXTURE.id);
    expect(JSON.stringify(workspaceBContracts)).not.toContain(CONTENT_DETAIL_FIXTURE.content.id);
    expect(JSON.stringify(workspaceBContracts)).not.toContain(CONTENT_REVISION_ONE_FIXTURE.id);
    expect(JSON.stringify(workspaceBContracts)).not.toContain(X_RENDERING_FIXTURE.id);

    expect(AUTHORIZATION_CONTEXT_FORBIDDEN_FIXTURE.reason).toBe("workspace_access_denied");
    expect(AUTHORIZATION_CONTEXT_UNAVAILABLE_FIXTURE.reason).toBe("authorization_context_unavailable");
    expect(AUTHORIZATION_CONTEXT_NOT_FOUND_FIXTURE.reason).toBe("workspace_not_found");
    expect(AUTHORIZATION_CONTEXT_INACTIVE_FIXTURE.workspace.is_active).toBe(false);
    expect(REVISION_CONFLICT_FIXTURE.error.current_revision).toBe(2);
    expect(CHANNEL_LIMIT_ERROR_FIXTURE.error.actual).toBe(281);
  });
});
