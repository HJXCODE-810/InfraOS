import { expect, test } from "@playwright/test";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`equipment stays under the pointer during a held click (${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/#simulation");
    await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
    const east = page.locator('.supply-equipment[data-asset-id="F-02"]');
    await east.scrollIntoViewIfNeeded();
    for (const expected of ["350 / 500", "0 / 500"]) {
      const before = (await east.boundingBox())!;
      await page.mouse.move(
        before.x + before.width / 2,
        before.y + before.height / 2,
      );
      await page.mouse.down();
      // A real held press must not move the control away before pointer-up.
      await page.waitForTimeout(250);
      const during = (await east.boundingBox())!;
      await page.mouse.up();
      expect(
        Math.abs(during.x - before.x),
        "horizontal movement while pressed",
      ).toBeLessThan(1);
      expect(
        Math.abs(during.y - before.y),
        "vertical movement while pressed",
      ).toBeLessThan(1);
      await expect(page.locator(".metric-grid strong").first()).toHaveText(
        expected,
      );
    }
  });
}

test("every starter equipment button and reset works without motion", async ({
  page,
}) => {
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  for (const [id, affected] of [
    ["SS-01", 500],
    ["F-01", 150],
    ["F-02", 350],
    ["B-01", 120],
    ["B-02", 30],
    ["B-03", 100],
    ["B-04", 250],
  ] as const) {
    const equipment = page.locator(`.supply-equipment[data-asset-id="${id}"]`);
    await equipment.click({ delay: 120, position: { x: 18, y: 20 } });
    await expect(equipment).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".metric-grid strong").first()).toHaveText(
      `${affected} / 500`,
    );
    await equipment.click({ delay: 120 });
    await expect(equipment).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".metric-grid strong").first()).toHaveText(
      "0 / 500",
    );
  }
  await page.locator('.supply-equipment[data-asset-id="F-02"]').click();
  await expect(page.locator(".metric-state strong")).toHaveText("Fault active");
  await page
    .getByRole("button", { name: "Reset scenario", exact: true })
    .click();
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await expect(
    page.getByRole("button", { name: "Reset scenario", exact: true }),
  ).toBeDisabled();
  const motion = await page
    .locator(".simulation-shell button")
    .evaluateAll((buttons) =>
      buttons.map((button) => ({
        transition: getComputedStyle(button).transitionDuration,
        animation: getComputedStyle(button).animationName,
      })),
    );
  expect(
    motion.every(
      (style) => style.transition === "0s" && style.animation === "none",
    ),
  ).toBe(true);
});

test("screening pagination, ranking, scope changes and candidate edits stay consistent", async ({
  page,
}) => {
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  const panel = page.getByRole("region", {
    name: "Automatic contingency screening",
    exact: true,
  });
  const run = panel.getByRole("button", {
    name: "Run complete pre-analysis",
    exact: true,
  });
  await run.click();
  await expect(panel.locator("tbody tr")).toHaveCount(10);
  await panel.getByRole("button", { name: "Next cases", exact: true }).click();
  await expect(panel.locator("tbody tr")).toHaveCount(3);
  await expect(
    panel.getByRole("button", { name: "Next cases", exact: true }),
  ).toBeDisabled();
  await panel
    .getByRole("button", { name: "Previous cases", exact: true })
    .click();
  await panel
    .getByRole("combobox", { name: "Rank cases by", exact: true })
    .selectOption("customers");
  await expect(
    panel.locator("tbody tr").first().locator("td").nth(1),
  ).toHaveText("500");
  await panel
    .getByRole("combobox", { name: "Study scope", exact: true })
    .selectOption("SELECTED_PAIRS");
  await expect(panel.locator("table")).toHaveCount(0);
  await expect(run).toBeDisabled();
  await page.locator('.supply-equipment[data-asset-id="F-02"]').click();
  await expect(page.locator(".metric-state strong")).toHaveText("Fault active");
  await run.click();
  await expect(
    panel.getByText(/1 scenario and 3 recovery plans evaluated/),
  ).toBeVisible();
  await page.locator('.supply-equipment[data-asset-id="F-01"]').click();
  await expect(panel.locator("table")).toHaveCount(0);
  await run.click();
  await expect(
    panel.getByText(/3 scenarios and 9 recovery plans evaluated/),
  ).toBeVisible();
});

test("cancel screening discards the late result and allows another run", async ({
  page,
}) => {
  let release: (() => void) | undefined;
  let intercept = true;
  await page.route("**/simulate/resilience-study", async (route) => {
    const response = await route.fetch();
    if (intercept)
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    await route.fulfill({ response }).catch(() => {});
  });
  await page.goto("/#simulation");
  const panel = page.getByRole("region", {
    name: "Automatic contingency screening",
    exact: true,
  });
  const run = panel.getByRole("button", {
    name: "Run complete pre-analysis",
    exact: true,
  });
  await run.click();
  await expect.poll(() => Boolean(release)).toBe(true);
  await panel
    .getByRole("button", { name: "Cancel study", exact: true })
    .click();
  intercept = false;
  release!();
  await expect(run).toBeEnabled();
  await expect(panel.locator("table")).toHaveCount(0);
  await run.click();
  await expect(
    panel.getByText(/13 scenarios and 39 recovery plans evaluated/),
  ).toBeVisible();
});

test("Home navigation keeps the active faults, crews and recovery result", async ({
  page,
}) => {
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page.locator('.supply-equipment[data-asset-id="F-02"]').click();
  const recovery = page.getByRole("region", {
    name: "Recovery planning",
    exact: true,
  });
  await recovery
    .getByRole("combobox", { name: "Repair crews", exact: true })
    .selectOption("2");
  await recovery
    .getByRole("button", { name: "Compare recovery plans", exact: true })
    .click();
  await expect(
    recovery.getByRole("table", {
      name: "Recovery policy comparison",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "InfraTwin OS home", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Welcome to InfraTwin OS.",
      exact: true,
    }),
  ).toBeFocused();
  await expect(
    page.getByRole("region", { name: "Recovery planning", exact: true }),
  ).toHaveCount(0);
  await page.locator(".simulation-entry").click();
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "350 / 500",
  );
  await expect(
    recovery.getByRole("combobox", { name: "Repair crews", exact: true }),
  ).toHaveValue("2");
  await expect(
    recovery.getByRole("table", {
      name: "Recovery policy comparison",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Understand your supply network.",
      exact: true,
    }),
  ).toBeFocused();
});

test("closed invalid generation settings show a useful error and presets recover", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page
    .getByText("Create a different practice network (optional)", {
      exact: true,
    })
    .click();
  const studio = page.getByRole("region", {
    name: "Synthetic City Studio",
    exact: true,
  });
  const advanced = studio.getByText(
    "Adjust supply layout and customer assumptions",
    { exact: true },
  );
  await advanced.click();
  await studio
    .getByLabel("Minimum service connections per customer group", {
      exact: true,
    })
    .fill("");
  await advanced.click();
  await studio
    .getByRole("button", { name: "Create exercise network", exact: true })
    .click();
  await expect(studio.getByRole("alert")).toContainText(
    "Minimum service connections",
  );
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "0 / 500",
  );
  await studio
    .getByRole("button", { name: /Larger distribution area/ })
    .click();
  await expect(studio.getByRole("alert")).toHaveCount(0);
  await studio
    .getByRole("button", { name: "Create exercise network", exact: true })
    .click();
  await expect(page.locator(".asset-card")).toHaveCount(58);
  expect(errors).toHaveLength(0);
});

test("a failed outage calculation can be retried without losing the selected fault", async ({
  page,
}) => {
  let fail = true;
  await page.route("**/simulate/outage", async (route) => {
    if (fail && route.request().postDataJSON().faults.length) {
      fail = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Temporary calculation failure." }),
      });
    } else await route.continue();
  });
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page.locator('.supply-equipment[data-asset-id="F-02"]').click();
  await expect(page.getByRole("alert")).toContainText(
    "Temporary calculation failure",
  );
  await page
    .getByRole("button", { name: "Retry outage calculation", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "350 / 500",
  );
  await expect(
    page.locator('.supply-equipment[data-asset-id="F-02"]'),
  ).toHaveAttribute("aria-pressed", "true");
});

test.describe("phone touch controls", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("East branch toggles off and on with touch", async ({ page }) => {
    await page.goto("/#simulation");
    await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
    const east = page.locator('.supply-equipment[data-asset-id="F-02"]');
    await east.tap();
    await expect(page.locator(".metric-grid strong").first()).toHaveText(
      "350 / 500",
    );
    await east.tap();
    await expect(page.locator(".metric-grid strong").first()).toHaveText(
      "0 / 500",
    );
  });
});

test("preset-load failure has its own retry and does not block manual faults", async ({
  page,
}) => {
  let fail = true;
  await page.route("**/scenario-presets", async (route) => {
    if (fail) {
      fail = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Presets temporarily unavailable" }),
      });
    } else await route.continue();
  });
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await expect(page.getByRole("alert")).toContainText(
    "Manual faults remain available",
  );
  await page.locator('.supply-equipment[data-asset-id="F-02"]').click();
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "350 / 500",
  );
  await page
    .getByRole("button", { name: "Retry incident presets", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(
    page
      .getByRole("combobox", { name: "Incident preset", exact: true })
      .locator("option"),
  ).toHaveCount(7);
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "350 / 500",
  );
});
