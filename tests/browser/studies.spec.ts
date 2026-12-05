import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { canonicalJson } from "@infratwin/contracts/studies";

async function prepare(page: import("@playwright/test").Page) {
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page
    .getByRole("combobox", { name: "Incident preset", exact: true })
    .selectOption("starter-v1-independent");
  await page
    .getByText("Adjust individual repair durations", { exact: true })
    .click();
  await page.getByLabel("Repair F-01 (minutes)", { exact: true }).fill("30");
  await page.getByLabel("Repair F-02 (minutes)", { exact: true }).fill("60");
  await page
    .getByText("Compare possible improvements and save a study", {
      exact: true,
    })
    .click();
  return page.locator(".improvement-workbench");
}

test("compare evidenced improvements, reopen original results, verify and print", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.print = () => {
      document.body.dataset.printChecked = String(
        !!document.querySelector("body > .print-study table") &&
          Array.from(document.querySelectorAll(".print-study details")).every(
            (item) => (item as HTMLDetailsElement).open,
          ),
      );
    };
  });
  const workbench = await prepare(page);
  await workbench
    .getByRole("button", { name: "Compare improvement options", exact: true })
    .click();
  const table = workbench.getByRole("table", {
    name: "Improvement comparison",
    exact: true,
  });
  await expect(
    table.getByRole("row", { name: /Unchanged baseline/ }),
  ).toContainText("34,500");
  await expect(
    table.getByRole("row", { name: /Additional crew/ }),
  ).toContainText("25,500");
  await expect(workbench).toContainText("26.1%");
  await workbench
    .getByRole("combobox", { name: "Goal", exact: true })
    .selectOption("CRITICAL_INTERRUPTION");
  await expect(table).toHaveCount(0);
  await workbench
    .getByRole("button", { name: "Compare improvement options", exact: true })
    .click();
  await expect(workbench).toContainText(
    "None of the tested alternatives improves the selected goal",
  );
  await workbench
    .getByRole("combobox", { name: "Goal", exact: true })
    .selectOption("CUSTOMER_INTERRUPTION");
  await workbench
    .getByLabel("Test a shorter repair assumption", { exact: true })
    .check();
  await workbench
    .getByRole("combobox", { name: "Fault to repair sooner", exact: true })
    .selectOption({ label: "F-02 · currently 60 min" });
  await workbench
    .getByLabel("Shorter repair minutes", { exact: true })
    .fill("30");
  await workbench
    .getByRole("button", { name: "Compare improvement options", exact: true })
    .click();
  await expect(table.getByRole("row", { name: /Repair F-02/ })).toContainText(
    "19,500",
  );
  const download = page.waitForEvent("download");
  await workbench
    .getByRole("button", { name: "Download complete study", exact: true })
    .click();
  const file = await download;
  const bytes = await readFile((await file.path())!);
  const archive = JSON.parse(bytes.toString());
  expect(archive.checksum).toMatch(/^[a-f0-9]{64}$/);
  const saved = page.getByRole("region", {
    name: "Saved study files",
    exact: true,
  });
  await saved.getByLabel("Study JSON file", { exact: true }).setInputFiles({
    name: "study.json",
    mimeType: "application/json",
    buffer: bytes,
  });
  await expect(saved).toContainText(
    "Imported stored results · not recalculated",
  );
  await expect(
    saved.getByRole("table", { name: "Improvement comparison", exact: true }),
  ).toContainText("19,500");
  await saved
    .getByRole("button", { name: "Verify by recalculating", exact: true })
    .click();
  await expect(saved).toContainText("Verified: stored results match");
  await saved
    .getByRole("button", { name: "Print study report", exact: true })
    .click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-print-checked",
    "true",
  );
  await expect(page.locator("body > .print-study")).toHaveCount(0);
  await expect(page.locator(".fault-list li")).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  const scroller = saved.getByRole("region", {
    name: "Scrollable improvement comparison",
    exact: true,
  });
  expect(
    await scroller.evaluate(
      (element) => element.scrollWidth > element.clientWidth,
    ),
  ).toBe(true);
  await saved.screenshot({ path: "test-results/saved-study.png" });
});

test("study imports reject corruption and distinguish checksums from recalculated truth", async ({
  page,
  request,
}) => {
  const workbench = await prepare(page);
  await workbench
    .getByRole("button", { name: "Compare improvement options", exact: true })
    .click();
  const download = page.waitForEvent("download");
  await workbench
    .getByRole("button", { name: "Download complete study", exact: true })
    .click();
  const file = await download;
  const archive = JSON.parse(await readFile((await file.path())!, "utf8"));
  const saved = page.getByRole("region", {
    name: "Saved study files",
    exact: true,
  });
  const input = saved.getByLabel("Study JSON file", { exact: true });
  archive.report.baseline.metrics.customerInterruptionMinutes = 1;
  await input.setInputFiles({
    name: "changed.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(archive)),
  });
  await expect(saved.getByRole("alert")).toContainText(
    "checksum does not match",
  );
  archive.checksum = createHash("sha256")
    .update(canonicalJson(archive.report))
    .digest("hex");
  await input.setInputFiles({
    name: "changed-rehashed.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(archive)),
  });
  await expect(saved).toContainText("not recalculated");
  await saved
    .getByRole("button", { name: "Verify by recalculating", exact: true })
    .click();
  await expect(saved).toContainText(
    "stored results differ from a new calculation",
  );
  await expect(
    saved
      .getByRole("table", { name: "Improvement comparison", exact: true })
      .getByRole("row", { name: /Unchanged baseline/ })
      .locator("td")
      .first(),
  ).toHaveText("1");
  await input.setInputFiles({
    name: "oversized.json",
    mimeType: "application/json",
    buffer: Buffer.alloc(1_048_577, "x"),
  });
  await expect(saved.getByRole("alert")).toContainText("no larger than 1 MiB");
  expect((await request.get("/api/v1/health")).ok()).toBe(true);
});

test("changing active faults invalidates an in-flight improvement study", async ({
  page,
}) => {
  await page.route("**/studies/compare", async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.fulfill({ response }).catch(() => {});
  });
  const workbench = await prepare(page);
  await workbench
    .getByRole("button", { name: "Compare improvement options", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reset scenario", exact: true })
    .click();
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page.waitForTimeout(700);
  await expect(workbench.locator(".study-report")).toHaveCount(0);
});

test("earlier crew assumptions give measured savings and the eight-crew cap is visible", async ({
  page,
}) => {
  const workbench = await prepare(page);
  await page
    .getByLabel("Crew 1 available at minute", { exact: true })
    .fill("10");
  await workbench.getByLabel("Add one repair crew", { exact: true }).uncheck();
  await workbench
    .getByLabel("Make an existing crew available earlier", { exact: true })
    .check();
  await workbench
    .getByRole("button", { name: "Compare improvement options", exact: true })
    .click();
  const table = workbench.getByRole("table", {
    name: "Improvement comparison",
    exact: true,
  });
  await expect(
    table.getByRole("row", { name: /Unchanged baseline/ }),
  ).toContainText("39,500");
  await expect(
    table.getByRole("row", { name: /Crew 1 available at minute 0/ }),
  ).toContainText("34,500");
  await expect(workbench).toContainText("5,000 connection-min saved");
  await page
    .getByRole("combobox", { name: "Repair crews", exact: true })
    .selectOption("8");
  await expect(
    workbench.getByLabel("Add one repair crew", { exact: true }),
  ).toBeDisabled();
  await expect(table).toHaveCount(0);
});
