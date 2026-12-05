import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("welcome navigation, reduced motion, reload and browser back", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome to InfraTwin OS." }),
  ).toBeVisible();
  await expect(page.locator(".scene-grid")).toHaveCSS("animation-name", "none");
  await page.screenshot({
    path: "test-results/welcome-page.png",
    fullPage: true,
  });
  await page.locator(".simulation-entry").click();
  await expect(
    page.getByRole("heading", { name: "Your supply network", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("region", { name: "Automatic contingency screening" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "InfraTwin OS home" }).click();
  await expect(page.locator(".simulation-entry")).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Your supply network", exact: true }),
  ).toBeVisible();
});
test("pre-analysis leaves manual faults alone, opens a case and invalidates on network change", async ({
  page,
}) => {
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  const panel = page.getByRole("region", {
    name: "Automatic contingency screening",
  });
  await panel
    .getByRole("button", { name: "Run complete pre-analysis" })
    .click();
  await expect(
    panel.getByText(/13 scenarios and 39 recovery plans evaluated/),
  ).toBeVisible();
  await expect(page.locator(".fault-list li")).toHaveCount(0);
  const downloading = page.waitForEvent("download");
  await panel
    .getByRole("button", { name: "Download full pre-analysis" })
    .click();
  const file = await downloading;
  const report = JSON.parse(await readFile((await file.path())!, "utf8"));
  expect(report.networkSnapshot.id).toBe("starter-v1");
  expect(report.cases).toHaveLength(13);
  expect(report.coverage.policyEvaluations).toBe(39);
  await panel.getByRole("button", { name: "Open scenario" }).first().click();
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "500 / 500",
  );
  await expect(page.locator(".fault-list li")).toHaveCount(1);
  await panel
    .getByRole("combobox", { name: "Study scope" })
    .selectOption("SELECTED_PAIRS");
  await panel
    .getByRole("button", { name: "Run complete pre-analysis" })
    .click();
  await expect(
    panel.getByText(/1 scenario and 3 recovery plans evaluated/),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Network", exact: true })
    .selectOption("navapur-v1");
  await expect(panel.locator("table")).toHaveCount(0);
  await expect(page.locator(".fault-list li")).toHaveCount(0);
});
test("late screening responses do not appear under another network", async ({
  page,
}) => {
  await page.route("**/simulate/resilience-study", async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.fulfill({ response }).catch(() => {});
  });
  await page.goto("/#simulation");
  const panel = page.getByRole("region", {
    name: "Automatic contingency screening",
  });
  await panel
    .getByRole("button", { name: "Run complete pre-analysis" })
    .click();
  await page
    .getByRole("combobox", { name: "Network", exact: true })
    .selectOption("navapur-v1");
  await page.waitForTimeout(900);
  await expect(panel.locator("table")).toHaveCount(0);
});

test("pre-analysis can be ranked by recovery impact and clears when assumptions change", async ({
  page,
}) => {
  await page.goto("/#simulation");
  const panel = page.getByRole("region", {
    name: "Automatic contingency screening",
  });
  await panel
    .getByRole("button", { name: "Run complete pre-analysis" })
    .click();
  await expect(
    panel.getByText(/13 scenarios and 39 recovery plans evaluated/),
  ).toBeVisible();
  await panel
    .getByRole("combobox", { name: "Rank cases by" })
    .selectOption("customer-minutes");
  await expect(
    panel.getByRole("table", { name: /Outage and repair outcomes/ }),
  ).toBeVisible();
  await panel
    .getByRole("combobox", { name: "Repair crews for pre-analysis" })
    .selectOption("2");
  await expect(panel.getByRole("table")).toHaveCount(0);
  await expect(
    panel.getByRole("button", { name: "Run complete pre-analysis" }),
  ).toBeEnabled();
});

test("opening a pre-analyzed case keeps the same shared crew and repair assumptions", async ({
  page,
}) => {
  await page.goto("/#simulation");
  const panel = page.getByRole("region", {
    name: "Automatic contingency screening",
  });
  await panel
    .getByRole("combobox", { name: "Repair crews for pre-analysis" })
    .selectOption("2");
  await panel.getByLabel("Assumed repair time per fault").fill("30");
  await panel
    .getByRole("button", { name: "Run complete pre-analysis" })
    .click();
  await expect(
    panel.getByText(/13 scenarios and 39 recovery plans evaluated/),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Open scenario" }).first().click();
  const recovery = page.getByRole("region", { name: "Recovery planning" });
  await expect(recovery.getByLabel("Repair crews")).toHaveValue("2");
  await expect(
    recovery.getByLabel(/Repair .* \(minutes\)/).first(),
  ).toHaveValue("30");
});
