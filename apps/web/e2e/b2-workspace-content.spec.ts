import { expect, test, type Page } from "@playwright/test";

import { installMockBackend } from "./fixtures/mock-backend";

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
  await switcher.focus();
  await switcher.press(direction === "next" ? "ArrowDown" : "ArrowUp");
  await switcher.press("Enter");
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
  await switchWorkspaceWithKeyboard(page, "next");
  await expect(page).toHaveURL(/\/workspaces\/workspace-b\/content$/);
  await expect(page.getByText("Workspace B loaded")).toBeAttached();
  delayedA.release();

  await expect(page.getByText("No canonical content yet")).toBeVisible();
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
