import { expect, test, type Page } from "@playwright/test";

import { installMockBackend, type MockBackendState } from "./fixtures/mock-backend";

async function signIn(page: Page, email: string, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.waitForFunction(() => {
    const button = Array.from(document.querySelectorAll("button")).find(
      (candidate) => candidate.textContent?.trim() === "Sign in",
    );
    return Boolean(button && Object.keys(button).some((key) => key.startsWith("__reactProps$")));
  });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("safe-test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replaceAll("/", "\\/")}$`));
}

async function createContent(page: Page, body: string) {
  const trigger = page.getByRole("button", { name: "Create content" });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Canonical body").fill(body);
  await dialog.getByRole("button", { name: "Create revision 1" }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
}

async function reviseContent(page: Page, body: string, expectedRevision: number) {
  const trigger = page.getByRole("button", { name: "Revise content" });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Canonical body").fill(body);
  await dialog.getByRole("button", { name: "Save new revision" }).click();
  await expect(page.getByText(`Revision ${expectedRevision} saved.`)).toBeAttached();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
}

async function switchWorkspaceWithKeyboard(page: Page, direction: "next" | "previous") {
  const switcher = page.getByRole("combobox", { name: "Workspace" });
  const before = page.url();
  await switcher.focus();
  await switcher.press(direction === "next" ? "ArrowDown" : "ArrowUp");
  await expect(page).toHaveURL(before);
  await page.getByRole("button", { name: "Switch workspace" }).click();
}

function appendExternalRevision(
  backend: MockBackendState,
  workspaceId: string,
  contentIndex: number,
  body: string,
) {
  const content = backend.contents[workspaceId][contentIndex];
  const current = content.revisions.at(-1)!;
  const revisionNumber = current.revision_number + 1;
  content.revisions.push({
    ...current,
    id: `${content.id}-revision-${revisionNumber}`,
    revision_number: revisionNumber,
    base_revision_number: current.revision_number,
    body,
    body_character_count: Array.from(body).length,
    created_at: new Date(Date.parse(current.created_at) + 60_000).toISOString(),
  });
}

test("B2 keeps canonical content partitioned across delayed keyboard workspace switches", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const backend = await installMockBackend(page, { accessApproved: true });
  const longABody = `Workspace A ${"x".repeat(269)}`;
  const shortABody = "Workspace A revision two.";
  const firstBBody = "Workspace B revision one.";
  const secondBBody = "Workspace B revision two.";

  await signIn(page, "member@example.test", "/workspaces/workspace-a/content");
  await expect(page.getByRole("heading", { name: "Canonical content", exact: true })).toBeVisible();
  await expect(page.getByText("No canonical content yet")).toBeVisible();

  await createContent(page, longABody);
  await expect(page.getByText("Revision 1 created.")).toBeAttached();
  await expect(page.getByText(longABody, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/X preview is 281 characters; the limit is 280/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "LinkedIn preview" })).toBeVisible();
  await expect(page.getByText(longABody, { exact: true }).last()).toBeVisible();

  await reviseContent(page, shortABody, 2);
  await expect(page.getByRole("button", { name: /^Revision 1 / })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Revision 2 / })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(shortABody, { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "X preview" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "LinkedIn preview" })).toBeVisible();

  const navItem = page.getByRole("link", { name: "Content" });
  await expect.poll(() => navItem.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");

  const delayedA = backend.delayNextContentList("workspace-a");
  await page.getByRole("button", { name: "Refresh content" }).click();
  await delayedA.requested;
  const switchIntentRequestIndex = backend.contentRequests.length;
  await switchWorkspaceWithKeyboard(page, "next");
  await expect(page).toHaveURL(/\/workspaces\/workspace-b\/content$/);
  await expect(page.getByText("Workspace B loaded")).toBeAttached();
  delayedA.release();

  await expect(page.getByText("No canonical content yet")).toBeVisible();
  expect(
    backend.contentRequests
      .slice(switchIntentRequestIndex)
      .filter((request) => request.path.includes("/workspaces/workspace-a/contents")),
  ).toEqual([]);
  await expect(page.getByText(shortABody, { exact: true })).toHaveCount(0);
  await createContent(page, firstBBody);
  await reviseContent(page, secondBBody, 2);
  await expect(page.getByText(secondBBody, { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Brand details are incomplete")).toBeVisible();

  await switchWorkspaceWithKeyboard(page, "previous");
  await expect(page).toHaveURL(/\/workspaces\/workspace-a\/content$/);
  await expect(page.getByText(shortABody, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(secondBBody, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Revision 2 / })).toHaveAttribute("aria-pressed", "true");

  expect(backend.contents["workspace-a"]).toHaveLength(1);
  expect(backend.contents["workspace-a"][0].revisions).toHaveLength(2);
  expect(backend.contents["workspace-b"]).toHaveLength(1);
  expect(backend.contents["workspace-b"][0].revisions).toHaveLength(2);
  expect(backend.contentRequests.length).toBeGreaterThan(0);
  for (const request of backend.contentRequests) {
    const workspaceId = request.path.split("/workspaces/")[1]?.split("/")[0];
    expect(request.workspaceHeader).toBe(workspaceId);
  }
});

test("delayed revise success keeps its descriptor while blocking navigation and allowing revision review", async ({ page }) => {
  const backend = await installMockBackend(page, { accessApproved: true });
  await signIn(page, "member@example.test", "/workspaces/workspace-a/content");
  await createContent(page, "Initiating content revision one");
  await reviseContent(page, "Initiating content revision two", 2);
  await createContent(page, "Blocked destination content");
  expect(backend.contents["workspace-a"]).toHaveLength(2);
  const blockedDestination = page.getByRole("button", {
    name: /Blocked destination content/,
  });
  const workspaceSwitcher = page.getByRole("combobox", { name: "Workspace" });
  const switchWorkspace = page.getByRole("button", { name: "Switch workspace" });
  await expect(blockedDestination).toBeVisible();
  await expect(workspaceSwitcher).toBeEnabled();
  await workspaceSwitcher.selectOption("workspace-b");
  await expect(switchWorkspace).toBeEnabled();
  await page.getByRole("button", { name: /Initiating content revision two/ }).click();

  const delay = backend.delayNextMutation("workspace-a", "revise");
  const trigger = page.getByRole("button", { name: "Revise content" });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  const field = dialog.getByLabel("Canonical body");
  await field.fill("Delayed revision three");
  await dialog.getByRole("button", { name: "Save new revision" }).click();
  await delay.requested;
  await expect(page).toHaveURL(/\/workspaces\/workspace-a\/content$/);

  await field.focus();
  const revisionOne = dialog.getByRole("button", { name: /Revision 1/ });
  await revisionOne.click();
  await expect(dialog.getByRole("heading", { name: "Reviewing revision 1" })).toBeVisible();
  await expect(revisionOne).toHaveAttribute("aria-pressed", "true");
  await expect(field).toHaveValue("Delayed revision three");
  await expect(field).toBeFocused();

  await field.press("Tab");
  const revisionTwo = dialog.getByRole("button", { name: /Revision 2/ });
  await expect(revisionTwo).toBeFocused();
  await revisionTwo.press("Enter");
  await expect(dialog.getByRole("heading", { name: "Reviewing revision 2" })).toBeVisible();
  await expect(revisionTwo).toHaveAttribute("aria-pressed", "true");
  await expect(revisionTwo).toBeFocused();
  await expect(field).toHaveValue("Delayed revision three");
  await expect(page).toHaveURL(/\/workspaces\/workspace-a\/content$/);

  delay.release();
  await expect(page.getByText("Revision 3 saved.")).toBeAttached();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/workspaces\/workspace-a\/content$/);
  await expect(switchWorkspace).toBeEnabled();
  await expect(trigger).toBeFocused();
});

test("delayed revise failure retains body, base operation, and error without queued navigation", async ({ page }) => {
  const backend = await installMockBackend(page, { accessApproved: true });
  await signIn(page, "member@example.test", "/workspaces/workspace-a/content");
  await createContent(page, "Failure source revision one");
  await reviseContent(page, "Failure source revision two", 2);
  await createContent(page, "Failure blocked destination");
  expect(backend.contents["workspace-a"]).toHaveLength(2);
  const blockedDestination = page.getByRole("button", {
    name: /Failure blocked destination/,
  });
  const workspaceSwitcher = page.getByRole("combobox", { name: "Workspace" });
  const switchWorkspace = page.getByRole("button", { name: "Switch workspace" });
  await expect(blockedDestination).toBeVisible();
  await workspaceSwitcher.selectOption("workspace-b");
  await expect(switchWorkspace).toBeEnabled();
  await page.getByRole("button", { name: /Failure source revision two/ }).click();

  const delay = backend.delayNextMutation("workspace-a", "revise");
  await page.getByRole("button", { name: "Revise content" }).click();
  const dialog = page.getByRole("dialog");
  const field = dialog.getByLabel("Canonical body");
  await field.fill("Body retained after delayed failure");
  await dialog.getByRole("button", { name: "Save new revision" }).click();
  await delay.requested;
  await expect(page).toHaveURL(/\/workspaces\/workspace-a\/content$/);

  await field.focus();
  const revisionOne = dialog.getByRole("button", { name: /Revision 1/ });
  await revisionOne.click();
  await expect(dialog.getByRole("heading", { name: "Reviewing revision 1" })).toBeVisible();
  await expect(revisionOne).toHaveAttribute("aria-pressed", "true");
  await expect(field).toHaveValue("Body retained after delayed failure");
  await expect(field).toBeFocused();

  delay.fail(500);
  await expect(dialog.getByText("Revision could not be saved. Your text is still here. Retry.")).toBeVisible();
  await expect(field).toHaveValue("Body retained after delayed failure");
  await expect(field).toBeFocused();
  await expect(page.getByText(/Revision \d+ saved\./)).toHaveCount(0);
  await expect(page).toHaveURL(/\/workspaces\/workspace-a\/content$/);
});

test("conflict latest failure supports retry, edited save, and explicit discard", async ({ page }) => {
  const backend = await installMockBackend(page, { accessApproved: true });
  await signIn(page, "member@example.test", "/workspaces/workspace-a/content");
  await createContent(page, "Conflict revision one");
  await page.getByRole("button", { name: "Revise content" }).click();
  const dialog = page.getByRole("dialog");
  const field = dialog.getByLabel("Canonical body");
  await field.fill("My conflict attempt");
  appendExternalRevision(backend, "workspace-a", 0, "External revision two");
  backend.failNextConflictLatest("workspace-a", "workspace-a-content-1", 500);
  await dialog.getByRole("button", { name: "Save new revision" }).click();

  await expect(dialog.getByText("The latest revision could not be loaded. Retry or discard your edit.")).toBeVisible();
  await expect(field).toHaveValue("My conflict attempt");
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Revise content" }).click();
  await expect(dialog).toBeVisible();
  await expect(field).toHaveValue("My conflict attempt");
  await expect(dialog.getByText("The latest revision could not be loaded. Retry or discard your edit.")).toBeVisible();
  await dialog.getByRole("button", { name: "Retry latest revision" }).click();
  await expect(dialog.getByRole("button", { name: "Save as revision 3" })).toBeEnabled();
  await field.fill("Edited after retry");

  appendExternalRevision(backend, "workspace-a", 0, "External revision three");
  backend.failNextConflictLatest("workspace-a", "workspace-a-content-1", 500);
  await dialog.getByRole("button", { name: "Save as revision 3" }).click();
  await expect(dialog.getByRole("button", { name: "Discard my edit" })).toBeVisible();
  await dialog.getByRole("button", { name: "Discard my edit" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("External revision three", { exact: true }).first()).toBeVisible();
  expect(backend.contents["workspace-a"][0].revisions).toHaveLength(3);
});

test.describe("terminal post-append refresh", () => {
  for (const status of [403, 404] as const) {
    test(`${status} clears protected editor state without success settlement`, async ({ page }) => {
      const backend = await installMockBackend(page, { accessApproved: true });
      await signIn(page, "member@example.test", "/workspaces/workspace-a/content");
      await createContent(page, `Terminal ${status} revision one`);

      const delay = backend.delayNextMutation("workspace-a", "revise");
      const trigger = page.getByRole("button", { name: "Revise content" });
      await trigger.click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Canonical body").fill(`Saved before terminal ${status}`);
      await dialog.getByRole("button", { name: "Save new revision" }).click();
      await delay.requested;
      backend.denyNextContentRequest("workspace-a", status);
      delay.release();

      await expect(dialog).toBeHidden();
      await expect(page.getByText(status === 403
        ? "You don’t have permission to view content in this workspace."
        : "This content could not be found in the current workspace.")).toBeVisible();
      await expect(page.getByText("Revision 2 saved.")).toHaveCount(0);
      await expect(page.getByText(`Saved before terminal ${status}`, { exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Revise content" })).toHaveCount(0);
      await expect.poll(() => page.evaluate(() => {
        const active = document.activeElement;
        if (!(active instanceof HTMLElement)) return null;
        return {
          connected: active.isConnected,
          hidden: active.closest('[hidden], [aria-hidden="true"], [inert]') !== null,
          reviseTrigger: active.matches("button") && (
            active.textContent?.trim() === "Revise content" ||
            active.getAttribute("aria-label") === "Revise content"
          ),
        };
      })).toEqual({ connected: true, hidden: false, reviseTrigger: false });
    });
  }
});

test("logout clears an open editor before a replacement principal loads", async ({ page }) => {
  await installMockBackend(page, { accessApproved: true });
  await signIn(page, "member@example.test", "/workspaces/workspace-a/content");
  await createContent(page, "Principal A saved body");
  await page.getByRole("button", { name: "Revise content" }).click();
  await page.getByLabel("Canonical body").fill("PRINCIPAL-A-UNSAVED-EDITOR-BODY");

  const signOut = page.getByRole("button", {
    name: "Sign out",
    includeHidden: true,
  }).first();
  await expect(signOut).toBeAttached();
  await signOut.dispatchEvent("click");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("PRINCIPAL-A-UNSAVED-EDITOR-BODY", { exact: true })).toHaveCount(0);

  await signIn(page, "second@example.test", "/workspaces/workspace-a/content");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("PRINCIPAL-A-UNSAVED-EDITOR-BODY", { exact: true })).toHaveCount(0);
});

test("view-only content never posts rendering creation", async ({ page }) => {
  const backend = await installMockBackend(page, {
    accessApproved: true,
    contentPermissions: ["content:view"],
  });
  backend.contents["workspace-a"].push({
    id: "workspace-a-view-only-content",
    workspaceId: "workspace-a",
    createdAt: "2026-11-30T08:00:00.000Z",
    revisions: [{
      schema_version: "content-revision.v1",
      id: "workspace-a-view-only-content-revision-1",
      workspace_id: "workspace-a",
      content_id: "workspace-a-view-only-content",
      revision_number: 1,
      base_revision_number: null,
      body: "View-only canonical body",
      body_character_count: 24,
      created_at: "2026-11-30T08:00:00.000Z",
    }],
  });

  await signIn(page, "member@example.test", "/workspaces/workspace-a/content");
  await page.getByRole("button", { name: /View-only canonical body/ }).click();
  await expect(page.getByText(
    "Preview unavailable. You can view this revision, but creating channel previews requires edit permission.",
  )).toHaveCount(2);
  expect(backend.contentRequests.filter(
    (request) => request.method === "POST" && request.path.includes("/renderings/"),
  )).toEqual([]);
});
