import type { Page } from "@playwright/test";
import type { components } from "@iterra/shared-types";

import {
  AUTHORIZATION_CONTEXT_A_FIXTURE,
  AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE,
  CONNECT_SESSION_FIXTURE,
  createWaitlistMemberStatusFixture,
  EMPTY_PLATFORM_STATUS_FIXTURE,
  WAITLIST_STATS_FIXTURE,
  WORKSPACE_A_FIXTURE,
  WORKSPACE_B_FIXTURE,
} from "../../src/test/fixtures/shared-contracts";
import { normalizeAndValidateCanonicalBody } from "../../src/lib/canonical-content-body";

export const MOCK_SUPABASE_ORIGIN = "https://supabase.e2e.test";
export const MOCK_CONNECT_TOKEN = "ct-e2e-single-use";

type Schemas = components["schemas"];
type ContentRevision = Schemas["ContentRevisionV1"];
type ContentDetail = Schemas["ContentDetailV1"];
type ContentSummary = Schemas["ContentSummaryV1"];
type ChannelRendering = Schemas["ChannelRenderingV1"];

type MockContent = {
  id: string;
  workspaceId: string;
  createdAt: string;
  revisions: ContentRevision[];
};

type DelayControl = {
  requested: Promise<void>;
  release: () => void;
};

type PendingDelay = {
  markRequested: () => void;
  waitForRelease: Promise<void>;
};

export type MockBackendState = {
  accessTokens: string[];
  authEmails: string[];
  oauthStartUrls: string[];
  contentRequests: Array<{ method: string; path: string; workspaceHeader: string | null }>;
  contents: Record<string, MockContent[]>;
  delayNextContentList: (workspaceId: string) => DelayControl;
};

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function base64Url(value: object) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function authResponse(email: string) {
  const userId = email.startsWith("second") ? "user-b" : "user-a";
  const now = Math.floor(Date.now() / 1_000);
  const accessToken = [
    base64Url({ alg: "HS256", typ: "JWT" }),
    base64Url({
      aud: "authenticated",
      email,
      exp: now + 3_600,
      iat: now,
      role: "authenticated",
      sub: userId,
      user_metadata: { full_name: email.split("@")[0] },
    }),
    "e2e-signature",
  ].join(".");
  const timestamp = new Date(now * 1_000).toISOString();
  const user = {
    id: userId,
    aud: "authenticated",
    role: "authenticated",
    email,
    email_confirmed_at: timestamp,
    last_sign_in_at: timestamp,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { full_name: email.split("@")[0] },
    identities: [],
    created_at: timestamp,
    updated_at: timestamp,
  };

  return {
    accessToken,
    body: {
      access_token: accessToken,
      token_type: "bearer",
      expires_in: 3_600,
      expires_at: now + 3_600,
      refresh_token: `refresh-${userId}`,
      user,
    },
  };
}

function detailFor(content: MockContent): ContentDetail {
  const revision = content.revisions.at(-1)!;
  return {
    schema_version: "content-detail.v1",
    content: {
      schema_version: "content.v1",
      id: content.id,
      workspace_id: content.workspaceId,
      current_revision_number: revision.revision_number,
      created_at: content.createdAt,
      updated_at: revision.created_at,
    },
    revision,
  };
}

function summaryFor(content: MockContent): ContentSummary {
  const detail = detailFor(content);
  return {
    schema_version: "content-summary.v1",
    id: content.id,
    workspace_id: content.workspaceId,
    current_revision_number: detail.content.current_revision_number,
    current_body_excerpt: detail.revision.body.slice(0, 160),
    created_at: content.createdAt,
    updated_at: detail.content.updated_at,
  };
}

function contentTimestamp(workspaceId: string, contentIndex: number, revisionNumber: number) {
  const workspaceOffset = workspaceId === "workspace-a" ? 0 : 12;
  return new Date(Date.UTC(2026, 10, 30, 8 + workspaceOffset, contentIndex, revisionNumber)).toISOString();
}

function jsonError(code: string, message: string, extras: Record<string, string | number>) {
  return {
    error: {
      code,
      message,
      correlation_id: "b2-e2e-correlation",
      ...extras,
    },
  };
}

export async function installMockBackend(
  page: Page,
  { accessApproved = false }: { accessApproved?: boolean } = {},
): Promise<MockBackendState> {
  const pendingListDelays = new Map<string, PendingDelay>();
  const state: MockBackendState = {
    accessTokens: [],
    authEmails: [],
    oauthStartUrls: [],
    contentRequests: [],
    contents: { "workspace-a": [], "workspace-b": [] },
    delayNextContentList(workspaceId) {
      const requested = deferred();
      const release = deferred();
      pendingListDelays.set(workspaceId, {
        markRequested: requested.resolve,
        waitForRelease: release.promise,
      });
      return { requested: requested.promise, release: release.resolve };
    },
  };

  await page.route(`${MOCK_SUPABASE_ORIGIN}/auth/v1/token**`, async (route) => {
    const payload = route.request().postDataJSON() as { email?: string } | null;
    const email = payload?.email?.trim().toLowerCase() || "member@example.test";
    const response = authResponse(email);
    state.authEmails.push(email);
    state.accessTokens.push(response.accessToken);
    await route.fulfill({ status: 200, json: response.body });
  });

  await page.route(`${MOCK_SUPABASE_ORIGIN}/auth/v1/logout**`, async (route) => {
    await route.fulfill({ status: 204, body: "" });
  });

  await page.route("**/api/v1/auth/logout", async (route) => {
    await route.fulfill({ status: 204, body: "" });
  });

  await page.route("**/api/v1/waitlist/me", async (route) => {
    await route.fulfill({
      status: 200,
      json: createWaitlistMemberStatusFixture({
        email: state.authEmails.at(-1) || "member@example.test",
        access_approved: accessApproved,
        approved_at: accessApproved ? new Date(0).toISOString() : null,
      }),
    });
  });

  await page.route("**/api/v1/waitlist", async (route) => {
    await route.fulfill({ status: 200, json: WAITLIST_STATS_FIXTURE });
  });

  await page.route("**/api/v1/connect/status", async (route) => {
    await route.fulfill({ status: 200, json: EMPTY_PLATFORM_STATUS_FIXTURE });
  });

  for (const endpoint of [
    "**/api/v1/linkedin/status",
    "**/api/v1/brand-profile",
    "**/api/v1/users/me/publishing-settings",
  ]) {
    await page.route(endpoint, async (route) => {
      await route.fulfill({ status: 200, json: {} });
    });
  }

  for (const endpoint of ["**/api/v1/content/drafts", "**/api/v1/content/calendar"]) {
    await page.route(endpoint, async (route) => {
      await route.fulfill({ status: 200, json: [] });
    });
  }

  await page.route("**/api/v1/workspaces/my", async (route) => {
    await route.fulfill({ status: 200, json: [WORKSPACE_A_FIXTURE, WORKSPACE_B_FIXTURE] });
  });

  await page.route("**/api/v1/connect/session", async (route) => {
    await route.fulfill({
      status: 200,
      json: { ...CONNECT_SESSION_FIXTURE, connect_token: MOCK_CONNECT_TOKEN },
    });
  });

  await page.context().route("**/api/v1/connect/*/start?**", async (route) => {
    const requestUrl = route.request().url();
    state.oauthStartUrls.push(requestUrl);
    const platform = new URL(requestUrl).pathname.split("/").at(-2) || "linkedin";
    const payload = JSON.stringify({
      type: "ittera_oauth",
      platform,
      status: "connected",
      username: `mock-${platform}`,
    });
    await route.fulfill({
      status: 200,
      contentType: "text/html",
      body: `<!doctype html><script>
        window.opener.postMessage(${payload}, window.location.origin);
        window.setTimeout(() => window.close(), 0);
      </script>`,
    });
  });

  await page.route("**/api/v1/workspaces/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const segments = url.pathname.split("/").filter(Boolean);
    const workspaceIndex = segments.indexOf("workspaces") + 1;
    const workspaceId = decodeURIComponent(segments[workspaceIndex] || "");
    const suffix = segments.slice(workspaceIndex + 1).map(decodeURIComponent);

    if (suffix.length === 1 && suffix[0] === "authorization-context") {
      const context = workspaceId === "workspace-b"
        ? AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE
        : AUTHORIZATION_CONTEXT_A_FIXTURE;
      await route.fulfill({ status: 200, json: context });
      return;
    }

    if (suffix[0] !== "contents") {
      await route.fallback();
      return;
    }

    state.contentRequests.push({
      method: request.method(),
      path: url.pathname,
      workspaceHeader: request.headers()["x-workspace-id"] ?? null,
    });

    if (!Object.hasOwn(state.contents, workspaceId) || request.headers()["x-workspace-id"] !== workspaceId) {
      await route.fulfill({ status: 403, json: { detail: "Workspace access denied" } });
      return;
    }

    const collection = state.contents[workspaceId];
    const contentId = suffix[1];
    const content = contentId ? collection.find((candidate) => candidate.id === contentId) : null;

    if (suffix.length === 1 && request.method() === "GET") {
      const delay = pendingListDelays.get(workspaceId);
      if (delay) {
        pendingListDelays.delete(workspaceId);
        delay.markRequested();
        await delay.waitForRelease;
      }
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = Number(url.searchParams.get("limit") ?? 50);
      const items = [...collection].reverse().map(summaryFor);
      const response = {
        schema_version: "content-list.v1",
        items: items.slice(offset, offset + limit),
        total: items.length,
        limit,
        offset,
      } satisfies Schemas["ContentListV1"];
      await route.fulfill({ status: 200, json: response });
      return;
    }

    if (suffix.length === 1 && request.method() === "POST") {
      const payload = request.postDataJSON() as Schemas["CreateContentRequest"];
      const body = normalizeAndValidateCanonicalBody(payload.body);
      if (body.error) {
        await route.fulfill({ status: 422, json: { detail: body.error } });
        return;
      }
      const contentIndex = collection.length + 1;
      const id = `${workspaceId}-content-${contentIndex}`;
      const createdAt = contentTimestamp(workspaceId, contentIndex, 1);
      const revision = {
        schema_version: "content-revision.v1",
        id: `${id}-revision-1`,
        workspace_id: workspaceId,
        content_id: id,
        revision_number: 1,
        base_revision_number: null,
        body: body.normalizedBody,
        body_character_count: body.characterCount,
        created_at: createdAt,
      } satisfies ContentRevision;
      const created: MockContent = { id, workspaceId, createdAt, revisions: [revision] };
      collection.push(created);
      await route.fulfill({ status: 201, json: detailFor(created) });
      return;
    }

    if (!content) {
      await route.fulfill({ status: 404, json: { detail: "Content not found" } });
      return;
    }

    if (suffix.length === 2 && request.method() === "GET") {
      await route.fulfill({ status: 200, json: detailFor(content) });
      return;
    }

    if (suffix[2] === "revisions" && suffix.length === 3 && request.method() === "GET") {
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = Number(url.searchParams.get("limit") ?? 50);
      const items = [...content.revisions].reverse();
      const response = {
        schema_version: "content-revision-list.v1",
        items: items.slice(offset, offset + limit),
        total: items.length,
        limit,
        offset,
      } satisfies Schemas["ContentRevisionListV1"];
      await route.fulfill({ status: 200, json: response });
      return;
    }

    if (suffix[2] === "revisions" && suffix.length === 3 && request.method() === "POST") {
      const payload = request.postDataJSON() as Schemas["AppendContentRevisionRequest"];
      const body = normalizeAndValidateCanonicalBody(payload.body);
      if (body.error) {
        await route.fulfill({ status: 422, json: { detail: body.error } });
        return;
      }
      const currentRevision = content.revisions.length;
      if (payload.expected_revision !== currentRevision) {
        await route.fulfill({
          status: 409,
          json: jsonError("revision_conflict", "A newer revision exists; review it and retry", {
            expected_revision: payload.expected_revision,
            current_revision: currentRevision,
          }),
        });
        return;
      }
      const revisionNumber = currentRevision + 1;
      const revision = {
        schema_version: "content-revision.v1",
        id: `${content.id}-revision-${revisionNumber}`,
        workspace_id: workspaceId,
        content_id: content.id,
        revision_number: revisionNumber,
        base_revision_number: currentRevision,
        body: body.normalizedBody,
        body_character_count: body.characterCount,
        created_at: contentTimestamp(workspaceId, collection.indexOf(content) + 1, revisionNumber),
      } satisfies ContentRevision;
      content.revisions.push(revision);
      await route.fulfill({ status: 201, json: detailFor(content) });
      return;
    }

    const revisionNumber = Number(suffix[3]);
    const revision = content.revisions.find((candidate) => candidate.revision_number === revisionNumber);
    if (!revision) {
      await route.fulfill({ status: 404, json: { detail: "Revision not found" } });
      return;
    }

    if (suffix.length === 4 && request.method() === "GET") {
      await route.fulfill({ status: 200, json: revision });
      return;
    }

    if (suffix[4] === "renderings") {
      const channel = suffix[5] as "x" | "linkedin";
      const limit = channel === "x" ? 280 : 3_000;
      const characterCount = Array.from(revision.body).length;
      if (characterCount > limit) {
        await route.fulfill({
          status: 422,
          json: jsonError("channel_limit_exceeded", `${channel} rendering exceeds ${limit} characters`, {
            channel,
            renderer_version: `${channel}-plain-text.v1`,
            limit,
            actual: characterCount,
          }),
        });
        return;
      }
      const rendering = {
        schema_version: "channel-rendering.v1",
        id: `${revision.id}-${channel}-rendering`,
        workspace_id: workspaceId,
        content_id: content.id,
        revision_number: revision.revision_number,
        channel,
        renderer_version: `${channel}-plain-text.v1`,
        rendered_text: revision.body,
        character_count: characterCount,
        created_at: revision.created_at,
      } satisfies ChannelRendering;

      if (suffix.length === 6 && request.method() === "POST") {
        await route.fulfill({ status: 200, json: rendering });
        return;
      }
      if (suffix[6] === "snapshot" && request.method() === "GET") {
        const snapshot = {
          schema_version: "content-snapshot.v1",
          workspace_id: workspaceId,
          content_id: content.id,
          revision_id: revision.id,
          revision_number: revision.revision_number,
          revision_body: revision.body,
          revision_created_at: revision.created_at,
          channel,
          rendering_id: rendering.id,
          renderer_version: rendering.renderer_version,
          rendered_text: rendering.rendered_text,
          rendering_character_count: rendering.character_count,
          rendering_created_at: rendering.created_at,
        } satisfies Schemas["ContentSnapshotV1"];
        await route.fulfill({ status: 200, json: snapshot });
        return;
      }
    }

    await route.fulfill({ status: 404, json: { detail: "Mock route not found" } });
  });

  return state;
}
