import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("compare repair policies, inspect timeline, export and invalidate changed assumptions", async ({
  page,
}) => {
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page
    .getByRole("combobox", { name: "Incident preset", exact: true })
    .selectOption("starter-v1-independent");
  await expect(page.locator(".fault-list li")).toHaveCount(2);
  const panel = page.getByRole("region", { name: "Recovery planning" });
  await panel
    .getByText("Adjust individual repair durations", { exact: true })
    .click();
  await panel.getByLabel("Repair F-01 (minutes)", { exact: true }).fill("30");
  await panel.getByLabel("Repair F-02 (minutes)", { exact: true }).fill("60");
  await expect(
    page.getByRole("combobox", { name: "Incident preset", exact: true }),
  ).toHaveValue("");
  await panel
    .getByRole("button", { name: "Compare recovery plans", exact: true })
    .click();
  const comparison = panel.getByRole("table", {
    name: "Recovery policy comparison",
  });
  await expect(
    comparison.getByRole("row", { name: /Critical facilities first/ }),
  ).toContainText("34,500");
  await expect(
    comparison.getByRole("row", { name: /Shortest repair first/ }),
  ).toContainText("36,000");
  await expect(
    panel.getByRole("table", { name: "Restoration timeline" }),
  ).toBeVisible();
  await panel
    .getByRole("combobox", { name: "Inspect repair priority" })
    .selectOption("SHORTEST_REPAIR");
  await expect(
    panel
      .getByRole("table", { name: "Repair assignments" })
      .getByRole("row")
      .nth(1),
  ).toContainText("F-01");
  const downloading = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download recovery report" }).click();
  const file = await downloading;
  const report = JSON.parse(await readFile((await file.path())!, "utf8"));
  expect(report.results).toHaveLength(3);
  expect(report.networkSnapshot.id).toBe("starter-v1");
  await panel
    .getByRole("combobox", { name: "Repair crews", exact: true })
    .selectOption("2");
  await expect(comparison).toHaveCount(0);
  await panel
    .getByRole("button", { name: "Compare recovery plans", exact: true })
    .click();
  await expect(
    comparison.getByRole("row", { name: /Critical facilities first/ }),
  ).toContainText("25,500");
  await panel
    .getByLabel("Crew 2 available at minute", { exact: true })
    .fill("5");
  await expect(comparison).toHaveCount(0);
  await panel
    .getByRole("button", { name: "Compare recovery plans", exact: true })
    .click();
  await expect(
    comparison.getByRole("row", { name: /Critical facilities first/ }),
  ).toContainText("26,250");
  await panel.screenshot({ path: "test-results/recovery-planning.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page
    .getByRole("combobox", { name: "Network", exact: true })
    .selectOption("navapur-v1");
  await expect(comparison).toHaveCount(0);
  await expect(
    panel.getByRole("button", { name: "Compare recovery plans", exact: true }),
  ).toBeDisabled();
});
test("late recovery result is discarded when the network changes", async ({
  page,
}) => {
  await page.route("**/recovery/compare", async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.fulfill({ response }).catch(() => {});
  });
  await page.goto("/#simulation");
  await page
    .getByRole("combobox", { name: "Incident preset", exact: true })
    .selectOption("starter-v1-single");
  const panel = page.getByRole("region", { name: "Recovery planning" });
  await panel
    .getByRole("button", { name: "Compare recovery plans", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Network", exact: true })
    .selectOption("navapur-v1");
  await page.waitForTimeout(900);
  await expect(panel.getByRole("table")).toHaveCount(0);
});
