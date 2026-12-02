import type { components } from "@iterra/shared-types";

type Schemas = components["schemas"];

export type WaitlistRequestContract = Schemas["WaitlistRequest"];
export type WaitlistResponseContract = Schemas["WaitlistResponse"];
export type WaitlistStatsContract = Schemas["WaitlistStatsResponse"];
export type WaitlistMemberStatusContract = Schemas["WaitlistMemberStatusResponse"];
export type PlatformStatusContract = Schemas["PlatformStatusResponse"];
export type ConnectSessionResponseContract = Schemas["ConnectSessionResponseV1"];
export type AuthorizationContextContract = Schemas["AuthorizationContextV1"];
export type WorkspaceDetailContract = Schemas["WorkspaceDetail"];
export type CreateContentRequestContract = Schemas["CreateContentRequest"];
export type AppendContentRevisionRequestContract = Schemas["AppendContentRevisionRequest"];
export type ContentDetailContract = Schemas["ContentDetailV1"];
export type ContentListContract = Schemas["ContentListV1"];
export type ContentRevisionContract = Schemas["ContentRevisionV1"];
export type ContentRevisionListContract = Schemas["ContentRevisionListV1"];
export type ChannelRenderingContract = Schemas["ChannelRenderingV1"];
export type ContentSnapshotContract = Schemas["ContentSnapshotV1"];
export type RevisionConflictContract = Schemas["RevisionConflictResponseV1"];
export type ChannelRenderingErrorContract = Schemas["ChannelRenderingErrorResponseV1"];

export const CONNECT_SESSION_FIXTURE = {
  schema_version: "connect-session.v1",
  connect_token: "ct-fixture-single-use",
} satisfies ConnectSessionResponseContract;

/** Developer B fake for the Developer A-owned authorization boundary. */
export const AUTHORIZATION_CONTEXT_FIXTURE = {
  schema_version: "authorization-context.v1",
  availability: "available",
  reason: null,
  workspace: {
    schema_version: "workspace-summary.v1",
    availability: "available",
    reason: null,
    id: "workspace-fixture",
    organization_id: "organization-fixture",
    organization_name: "Fixture Organization",
    name: "Fixture Workspace",
    slug: "fixture-workspace",
    is_active: true,
  },
  brand: {
    schema_version: "brand-summary.v1",
    availability: "degraded",
    reason: "brand_profile_not_provisioned",
    id: null,
    workspace_id: "workspace-fixture",
    name: "Fixture Workspace",
    profile_version: null,
    brand_colors: {},
    logo_url: null,
  },
  role: "manager",
  permissions: ["workspace:view"],
  white_label: {
    schema_version: "white-label-summary.v1",
    availability: "available",
    reason: null,
    enabled: false,
    primary_color: "#6366F1",
    secondary_color: "#A5B4FC",
    logo_url: null,
    sender_name: "Iterra Reports",
    hide_powered_by: false,
  },
} satisfies AuthorizationContextContract;

export const WORKSPACE_A_FIXTURE = {
  id: "workspace-a",
  organization_id: "organization-fixture",
  name: "Workspace A",
  slug: "workspace-a",
  client_name: "Client A",
  client_email: null,
  is_active: true,
  brand_colors: { primary: "#6366F1" },
  logo_url: null,
  settings: {},
  created_at: "2026-11-30T03:00:00Z",
  updated_at: "2026-11-30T03:00:00Z",
  stats: null,
  my_role: "manager",
  organization_name: "Fixture Organization",
} satisfies WorkspaceDetailContract;

export const WORKSPACE_B_FIXTURE = {
  ...WORKSPACE_A_FIXTURE,
  id: "workspace-b",
  name: "Workspace B",
  slug: "workspace-b",
  client_name: "Client B",
  brand_colors: null,
  my_role: "editor",
} satisfies WorkspaceDetailContract;

export const AUTHORIZATION_CONTEXT_A_FIXTURE = {
  ...AUTHORIZATION_CONTEXT_FIXTURE,
  workspace: {
    ...AUTHORIZATION_CONTEXT_FIXTURE.workspace,
    id: WORKSPACE_A_FIXTURE.id,
    name: WORKSPACE_A_FIXTURE.name,
    slug: WORKSPACE_A_FIXTURE.slug,
  },
  brand: {
    ...AUTHORIZATION_CONTEXT_FIXTURE.brand,
    availability: "available",
    reason: null,
    id: "brand-a",
    workspace_id: WORKSPACE_A_FIXTURE.id,
    name: "Brand A",
    profile_version: 1,
  },
  permissions: ["workspace:view", "content:view", "content:create", "content:edit"],
} satisfies AuthorizationContextContract;

export const AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE = {
  ...AUTHORIZATION_CONTEXT_FIXTURE,
  workspace: {
    ...AUTHORIZATION_CONTEXT_FIXTURE.workspace,
    id: WORKSPACE_B_FIXTURE.id,
    name: WORKSPACE_B_FIXTURE.name,
    slug: WORKSPACE_B_FIXTURE.slug,
  },
  brand: {
    ...AUTHORIZATION_CONTEXT_FIXTURE.brand,
    workspace_id: WORKSPACE_B_FIXTURE.id,
    name: WORKSPACE_B_FIXTURE.name,
  },
  role: "editor",
  permissions: ["workspace:view", "content:view", "content:create", "content:edit"],
} satisfies AuthorizationContextContract;

export const AUTHORIZATION_CONTEXT_FORBIDDEN_FIXTURE = {
  ...AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE,
  availability: "unavailable",
  reason: "workspace_access_denied",
  permissions: [],
} satisfies AuthorizationContextContract;

export const AUTHORIZATION_CONTEXT_UNAVAILABLE_FIXTURE = {
  ...AUTHORIZATION_CONTEXT_A_FIXTURE,
  availability: "unavailable",
  reason: "authorization_context_unavailable",
  permissions: [],
} satisfies AuthorizationContextContract;

export const AUTHORIZATION_CONTEXT_NOT_FOUND_FIXTURE = {
  ...AUTHORIZATION_CONTEXT_A_FIXTURE,
  availability: "unavailable",
  reason: "workspace_not_found",
  workspace: {
    ...AUTHORIZATION_CONTEXT_A_FIXTURE.workspace,
    availability: "unavailable",
    reason: "workspace_not_found",
    id: "workspace-missing",
    name: "Missing Workspace",
    slug: "workspace-missing",
  },
  brand: {
    ...AUTHORIZATION_CONTEXT_A_FIXTURE.brand,
    availability: "unavailable",
    reason: "workspace_not_found",
    id: null,
    workspace_id: "workspace-missing",
    name: "Missing Workspace",
    profile_version: null,
  },
  permissions: [],
} satisfies AuthorizationContextContract;

export const AUTHORIZATION_CONTEXT_INACTIVE_FIXTURE = {
  ...AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE,
  availability: "unavailable",
  reason: "workspace_inactive",
  workspace: {
    ...AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE.workspace,
    availability: "unavailable",
    reason: "workspace_inactive",
    is_active: false,
  },
  permissions: [],
} satisfies AuthorizationContextContract;

export const CREATE_CONTENT_REQUEST_FIXTURE = {
  body: "A deterministic canonical body.",
} satisfies CreateContentRequestContract;

export const APPEND_CONTENT_REVISION_REQUEST_FIXTURE = {
  body: "A revised deterministic canonical body.",
  expected_revision: 1,
} satisfies AppendContentRevisionRequestContract;

export const CONTENT_REVISION_ONE_FIXTURE = {
  schema_version: "content-revision.v1",
  id: "revision-a-1",
  workspace_id: WORKSPACE_A_FIXTURE.id,
  content_id: "content-a",
  revision_number: 1,
  base_revision_number: null,
  body: CREATE_CONTENT_REQUEST_FIXTURE.body,
  body_character_count: 31,
  created_at: "2026-11-30T03:30:00Z",
} satisfies ContentRevisionContract;

export const CONTENT_DETAIL_FIXTURE = {
  schema_version: "content-detail.v1",
  content: {
    schema_version: "content.v1",
    id: CONTENT_REVISION_ONE_FIXTURE.content_id,
    workspace_id: WORKSPACE_A_FIXTURE.id,
    current_revision_number: 1,
    created_at: CONTENT_REVISION_ONE_FIXTURE.created_at,
    updated_at: CONTENT_REVISION_ONE_FIXTURE.created_at,
  },
  revision: CONTENT_REVISION_ONE_FIXTURE,
} satisfies ContentDetailContract;

export const CONTENT_LIST_FIXTURE = {
  schema_version: "content-list.v1",
  items: [
    {
      schema_version: "content-summary.v1",
      id: CONTENT_DETAIL_FIXTURE.content.id,
      workspace_id: WORKSPACE_A_FIXTURE.id,
      current_revision_number: 1,
      current_body_excerpt: CREATE_CONTENT_REQUEST_FIXTURE.body,
      created_at: CONTENT_REVISION_ONE_FIXTURE.created_at,
      updated_at: CONTENT_REVISION_ONE_FIXTURE.created_at,
    },
  ],
  total: 1,
  limit: 50,
  offset: 0,
} satisfies ContentListContract;

export const CONTENT_REVISION_LIST_FIXTURE = {
  schema_version: "content-revision-list.v1",
  items: [CONTENT_REVISION_ONE_FIXTURE],
  total: 1,
  limit: 50,
  offset: 0,
} satisfies ContentRevisionListContract;

export const X_RENDERING_FIXTURE = {
  schema_version: "channel-rendering.v1",
  id: "rendering-a-1-x-v1",
  workspace_id: WORKSPACE_A_FIXTURE.id,
  content_id: CONTENT_DETAIL_FIXTURE.content.id,
  revision_number: 1,
  channel: "x",
  renderer_version: "x-weighted-text.v2",
  rendered_text: CREATE_CONTENT_REQUEST_FIXTURE.body,
  character_count: 31,
  created_at: "2026-11-30T03:30:01Z",
} satisfies ChannelRenderingContract;

export const LINKEDIN_RENDERING_FIXTURE = {
  ...X_RENDERING_FIXTURE,
  id: "rendering-a-1-linkedin-v1",
  channel: "linkedin",
  renderer_version: "linkedin-plain-text.v1",
} satisfies ChannelRenderingContract;

export const CONTENT_SNAPSHOT_FIXTURE = {
  schema_version: "content-snapshot.v1",
  workspace_id: WORKSPACE_A_FIXTURE.id,
  content_id: CONTENT_DETAIL_FIXTURE.content.id,
  revision_id: CONTENT_REVISION_ONE_FIXTURE.id,
  revision_number: 1,
  revision_body: CONTENT_REVISION_ONE_FIXTURE.body,
  revision_created_at: CONTENT_REVISION_ONE_FIXTURE.created_at,
  channel: "x",
  rendering_id: X_RENDERING_FIXTURE.id,
  renderer_version: X_RENDERING_FIXTURE.renderer_version,
  rendered_text: X_RENDERING_FIXTURE.rendered_text,
  rendering_character_count: X_RENDERING_FIXTURE.character_count,
  rendering_created_at: X_RENDERING_FIXTURE.created_at,
} satisfies ContentSnapshotContract;

export const CREATE_CONTENT_B_REQUEST_FIXTURE = {
  body: "Workspace B canonical body.",
} satisfies CreateContentRequestContract;

export const CONTENT_B_REVISION_ONE_FIXTURE = {
  schema_version: "content-revision.v1",
  id: "revision-b-1",
  workspace_id: WORKSPACE_B_FIXTURE.id,
  content_id: "content-b",
  revision_number: 1,
  base_revision_number: null,
  body: CREATE_CONTENT_B_REQUEST_FIXTURE.body,
  body_character_count: 27,
  created_at: "2026-11-30T04:30:00Z",
} satisfies ContentRevisionContract;

export const CONTENT_B_DETAIL_FIXTURE = {
  schema_version: "content-detail.v1",
  content: {
    schema_version: "content.v1",
    id: CONTENT_B_REVISION_ONE_FIXTURE.content_id,
    workspace_id: WORKSPACE_B_FIXTURE.id,
    current_revision_number: 1,
    created_at: CONTENT_B_REVISION_ONE_FIXTURE.created_at,
    updated_at: CONTENT_B_REVISION_ONE_FIXTURE.created_at,
  },
  revision: CONTENT_B_REVISION_ONE_FIXTURE,
} satisfies ContentDetailContract;

export const CONTENT_B_LIST_FIXTURE = {
  schema_version: "content-list.v1",
  items: [
    {
      schema_version: "content-summary.v1",
      id: CONTENT_B_DETAIL_FIXTURE.content.id,
      workspace_id: WORKSPACE_B_FIXTURE.id,
      current_revision_number: 1,
      current_body_excerpt: CREATE_CONTENT_B_REQUEST_FIXTURE.body,
      created_at: CONTENT_B_REVISION_ONE_FIXTURE.created_at,
      updated_at: CONTENT_B_REVISION_ONE_FIXTURE.created_at,
    },
  ],
  total: 1,
  limit: 50,
  offset: 0,
} satisfies ContentListContract;

export const CONTENT_B_REVISION_LIST_FIXTURE = {
  schema_version: "content-revision-list.v1",
  items: [CONTENT_B_REVISION_ONE_FIXTURE],
  total: 1,
  limit: 50,
  offset: 0,
} satisfies ContentRevisionListContract;

export const CONTENT_B_X_RENDERING_FIXTURE = {
  schema_version: "channel-rendering.v1",
  id: "rendering-b-1-x-v1",
  workspace_id: WORKSPACE_B_FIXTURE.id,
  content_id: CONTENT_B_DETAIL_FIXTURE.content.id,
  revision_number: 1,
  channel: "x",
  renderer_version: "x-weighted-text.v2",
  rendered_text: CREATE_CONTENT_B_REQUEST_FIXTURE.body,
  character_count: 27,
  created_at: "2026-11-30T04:30:01Z",
} satisfies ChannelRenderingContract;

export const CONTENT_B_SNAPSHOT_FIXTURE = {
  schema_version: "content-snapshot.v1",
  workspace_id: WORKSPACE_B_FIXTURE.id,
  content_id: CONTENT_B_DETAIL_FIXTURE.content.id,
  revision_id: CONTENT_B_REVISION_ONE_FIXTURE.id,
  revision_number: 1,
  revision_body: CONTENT_B_REVISION_ONE_FIXTURE.body,
  revision_created_at: CONTENT_B_REVISION_ONE_FIXTURE.created_at,
  channel: "x",
  rendering_id: CONTENT_B_X_RENDERING_FIXTURE.id,
  renderer_version: CONTENT_B_X_RENDERING_FIXTURE.renderer_version,
  rendered_text: CONTENT_B_X_RENDERING_FIXTURE.rendered_text,
  rendering_character_count: CONTENT_B_X_RENDERING_FIXTURE.character_count,
  rendering_created_at: CONTENT_B_X_RENDERING_FIXTURE.created_at,
} satisfies ContentSnapshotContract;

export const REVISION_CONFLICT_FIXTURE = {
  error: {
    code: "revision_conflict",
    message: "A newer revision exists; refresh and retry",
    correlation_id: "correlation-fixture",
    expected_revision: 1,
    current_revision: 2,
  },
} satisfies RevisionConflictContract;

export const CHANNEL_LIMIT_ERROR_FIXTURE = {
  error: {
    code: "channel_limit_exceeded",
    message: "x rendering exceeds 280 characters",
    correlation_id: "correlation-fixture",
    channel: "x",
    renderer_version: "x-weighted-text.v2",
    limit: 280,
    actual: 281,
  },
} satisfies ChannelRenderingErrorContract;

export const WAITLIST_REQUEST_FIXTURE = {
  email: "member@example.test",
  name: "Member",
  profession: "Creator",
} satisfies WaitlistRequestContract;

export const WAITLIST_RESPONSE_FIXTURE = {
  message: "Already on the waitlist",
  position: 4,
  already_joined: true,
  confirmation_email: false,
  total_joined: 42,
  total_seats: 100,
  remaining_seats: 58,
  recent_joiners: [],
} satisfies WaitlistResponseContract;

export const WAITLIST_STATS_FIXTURE = {
  total_joined: 42,
  total_seats: 100,
  remaining_seats: 58,
  recent_joiners: [],
} satisfies WaitlistStatsContract;

export function createWaitlistMemberStatusFixture(
  overrides: Partial<WaitlistMemberStatusContract> = {},
): WaitlistMemberStatusContract {
  return {
    email: "member@example.test",
    joined: true,
    access_approved: false,
    approved_at: null,
    position: 4,
    total_joined: 42,
    total_seats: 100,
    remaining_seats: 58,
    ...overrides,
  };
}

export const EMPTY_PLATFORM_STATUS_FIXTURE = [] satisfies PlatformStatusContract[];

export const PLATFORM_STATUS_FIXTURE = {
  platform: "linkedin",
  connected: true,
  platform_username: "mock-linkedin",
  last_synced_at: null,
  synced_posts: 0,
  scopes: [],
  posting_ready: false,
  read_sync_ready: false,
  missing_posting_scopes: [],
  missing_read_scopes: [],
  reconnect_required: false,
  message: null,
  sync_status: null,
  sync_error: null,
  sync_started_at: null,
} satisfies PlatformStatusContract;
