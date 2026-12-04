import { expect, test } from "@playwright/test";
test("Vite serves the MapLibre module worker", async ({ page }) => {
  const workerResponse = page.waitForResponse(
    (response) =>
      response.url().includes("maplibre-gl-worker") &&
      !response.url().includes("?worker&url"),
  );
  await page.goto("/");
  const response = await workerResponse;
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("javascript");
  await expect(page.locator(".maplibregl-canvas")).toBeVisible();
  await expect(
    page.getByText("Map unavailable.", { exact: false }),
  ).toHaveCount(0);
});
test("starter fault, connection fault, reset and Navapur workflow", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page
    .locator(".asset-card")
    .filter({ hasText: "F-02" })
    .getByRole("checkbox")
    .check();
  await expect(page.locator(".metric-grid strong").first()).toContainText(
    "350",
  );
  await page.getByRole("button", { name: "Reset scenario" }).click();
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page
    .locator(".connection-row")
    .filter({ hasText: "B-01" })
    .getByRole("checkbox")
    .check();
  await expect(page.locator(".metric-grid strong").first()).toContainText(
    "120",
  );
  await page.getByRole("combobox").selectOption("navapur-v1");
  await expect(page.locator(".metric-grid strong").first()).toContainText(
    "1,580",
  );
  await expect(page.locator(".asset-card")).toHaveCount(22);
  await expect(
    page.getByRole("region", { name: "Fictional campus map" }),
  ).toBeVisible();
});
test("asset list remains usable without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = (() =>
      null) as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/");
  await expect(
    page.getByText("WebGL map unavailable.", { exact: false }),
  ).toBeVisible();
  await expect(page.locator(".asset-card")).toHaveCount(7);
});
test("older responses cannot overwrite a newer network", async ({ page }) => {
  await page.route("**/simulate/outage", async (route) => {
    const response = await route.fetch();
    if (route.request().postDataJSON().networkId === "starter-v1")
      await new Promise((resolve) => setTimeout(resolve, 700));
    await route.fulfill({ response });
  });
  await page.goto("/");
  await page.getByRole("combobox").selectOption("navapur-v1");
  await expect(page.locator(".metric-grid strong").first()).toContainText(
    "1,580",
  );
  await page.waitForTimeout(900);
  await expect(page.locator(".metric-grid strong").first()).toContainText(
    "1,580",
  );
});
