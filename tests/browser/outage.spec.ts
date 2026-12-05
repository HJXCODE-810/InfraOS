import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("generate, fault, reset, export and reproduce a synthetic city", async ({
  page,
}) => {
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page
    .getByText("Create a different practice network (optional)", {
      exact: true,
    })
    .click();
  const studio = page.getByRole("region", { name: "Synthetic City Studio" });
  await studio
    .getByText("Adjust supply layout and customer assumptions", { exact: true })
    .click();
  await studio
    .getByLabel("Minimum service connections per customer group", {
      exact: true,
    })
    .fill("20");
  await studio
    .getByLabel("Maximum service connections per customer group", {
      exact: true,
    })
    .fill("20");
  await studio
    .getByRole("button", { name: "Create exercise network", exact: true })
    .click();
  await expect(page.locator(".asset-card")).toHaveCount(19);
  await page
    .getByText("Asset and connection list (alternative controls)", {
      exact: true,
    })
    .click();
  await expect(page.locator(".metric-grid strong").first()).toContainText(
    "240",
  );
  await page
    .locator(".asset-card")
    .filter({ has: page.locator("small", { hasText: /^G-F-1$/ }) })
    .getByRole("checkbox")
    .check();
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "120 / 240",
  );
  await page.getByRole("button", { name: "Reset scenario" }).click();
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page
    .getByText("Create a different practice network (optional)", {
      exact: true,
    })
    .click();
  const downloadPromise = page.waitForEvent("download");
  await studio.getByRole("button", { name: "Download network model" }).click();
  const download = await downloadPromise;
  const snapshot = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(snapshot.config.seed).toBe(42);
  expect(snapshot.network.nodes).toHaveLength(19);
  expect(snapshot.snapshotHash).toMatch(/^[a-f0-9]{64}$/);
  await studio
    .getByRole("button", { name: "Create exercise network", exact: true })
    .click();
  const setupDisclosure = page.locator(".optional-setup");
  await expect(setupDisclosure).toHaveJSProperty("open", false);
  await setupDisclosure.locator("summary").first().click();
  await expect(setupDisclosure).toHaveJSProperty("open", true);
  const updatedStudio = page.getByRole("region", {
    name: "Synthetic City Studio",
  });
  await expect(
    updatedStudio.getByRole("button", {
      name: "Create exercise network",
      exact: true,
    }),
  ).toBeEnabled();
  const setup = updatedStudio.locator("details").first();
  if (
    !(await setup.evaluate((element) => (element as HTMLDetailsElement).open))
  )
    await setup.locator("summary").click();
  await expect(
    updatedStudio.getByText(
      "Network model ready to download. Layout reference: 42. The file contains the network and settings for this exercise.",
      { exact: true },
    ),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Network", exact: true })
    .selectOption("starter-v1");
  await expect(page.locator(".asset-card")).toHaveCount(7);
});
test("incident presets show server supply explanations and reset on network change", async ({
  page,
}) => {
  await page.goto("/#simulation");
  const preset = page.getByRole("combobox", {
    name: "Incident preset",
    exact: true,
  });
  await expect(preset.locator("option")).toHaveCount(7);
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await preset.selectOption("starter-v1-nested");
  await expect(page.locator(".metric-grid strong").first()).toContainText(
    "500",
  );
  const hospital = page
    .locator(".asset-card")
    .filter({ has: page.locator("small", { hasText: /^B-03/ }) });
  await page
    .getByText("Asset and connection list (alternative controls)", {
      exact: true,
    })
    .click();
  await hospital.getByText("Supply explanation", { exact: true }).click();
  await expect(
    hospital.getByText("Supply path: SS-01 → F-02 → B-03", { exact: true }),
  ).toBeVisible();
  await expect(
    hospital.getByText("Fault references: nested-1, nested-2", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Network", exact: true })
    .selectOption("navapur-v1");
  await expect(preset).toHaveValue("");
  await expect(page.locator(".fault-list li")).toHaveCount(0);
  await preset.selectOption("navapur-v1-critical");
  await expect(page.locator(".metric-grid strong").first()).toContainText("90");
});
test("supply diagram loads without a geographic map worker", async ({
  page,
}) => {
  const workerRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("maplibre-gl-worker"))
      workerRequests.push(request.url());
  });
  await page.goto("/#simulation");
  await expect(page.locator(".supply-equipment")).toHaveCount(7);
  await expect(page.locator(".supply-links")).toBeVisible();
  expect(workerRequests).toHaveLength(0);
});
test("starter fault, connection fault, reset and Navapur workflow", async ({
  page,
}) => {
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page
    .getByText("Asset and connection list (alternative controls)", {
      exact: true,
    })
    .click();
  await page
    .locator(".asset-card")
    .filter({ has: page.locator("small", { hasText: /^F-02$/ }) })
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
  await page
    .getByRole("combobox", { name: "Network", exact: true })
    .selectOption("navapur-v1");
  await expect(page.locator(".metric-grid strong").first()).toContainText(
    "1,580",
  );
  await expect(page.locator(".asset-card")).toHaveCount(22);
  await expect(
    page.getByRole("region", { name: "Synthetic supply schematic" }),
  ).toBeVisible();
});
test("diagram and alternative controls remain usable without WebGL", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = (() =>
      null) as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/#simulation");
  await expect(
    page.locator('.supply-equipment[data-asset-id="F-02"]'),
  ).toBeVisible();
  await page.locator('.supply-equipment[data-asset-id="F-02"]').click();
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "350 / 500",
  );
  await page
    .getByText("Asset and connection list (alternative controls)", {
      exact: true,
    })
    .click();
  await expect(page.locator(".asset-card")).toHaveCount(7);
});
test("older responses cannot overwrite a newer network", async ({ page }) => {
  await page.route("**/simulate/outage", async (route) => {
    const response = await route.fetch();
    if (route.request().postDataJSON().networkId === "starter-v1")
      await new Promise((resolve) => setTimeout(resolve, 700));
    await route.fulfill({ response });
  });
  await page.goto("/#simulation");
  await page
    .getByRole("combobox", { name: "Network", exact: true })
    .selectOption("navapur-v1");
  await expect(page.locator(".metric-grid strong").first()).toContainText(
    "1,580",
  );
  await page.waitForTimeout(900);
  await expect(page.locator(".metric-grid strong").first()).toContainText(
    "1,580",
  );
});
