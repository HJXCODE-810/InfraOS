import { expect, test } from "@playwright/test";

test("equipment toggles explain nested failures without claiming upstream supply is restored", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  const east = page.locator('.supply-equipment[data-asset-id="F-02"]');
  const source = page.locator('.supply-equipment[data-asset-id="SS-01"]');
  await east.click();
  await expect(east).toHaveAttribute("aria-pressed", "true");
  await expect(east).toHaveAttribute("data-status", "FAILED");
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "350 / 500",
  );
  await expect(
    page.locator('.supply-equipment[data-asset-id="B-03"]'),
  ).toHaveAttribute("data-status", "DISCONNECTED");
  const reasoning = page.getByRole("region", {
    name: "Supply reasoning",
    exact: true,
  });
  await reasoning
    .getByRole("combobox", { name: "Explain supply to", exact: true })
    .selectOption("B-03");
  await expect(reasoning).toContainText("This item has no local fault");
  await expect(reasoning.getByRole("list")).toContainText("East branch (F-02)");
  await page
    .getByRole("button", { name: "View network and faults", exact: true })
    .click();
  await page.screenshot({
    path: "test-results/supply-network-east-failure.png",
  });
  await source.click();
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "500 / 500",
  );
  await east.click();
  await expect(east).toHaveAttribute("aria-pressed", "false");
  await expect(east).toHaveAttribute("data-status", "DISCONNECTED");
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "500 / 500",
  );
  await reasoning
    .getByRole("combobox", { name: "Explain supply to", exact: true })
    .selectOption("B-03");
  await expect(reasoning.getByRole("list")).toContainText("Substation (SS-01)");
  await expect(reasoning.getByRole("list")).not.toContainText("East branch");
  await page
    .getByRole("button", { name: "View network and faults", exact: true })
    .click();
  await page.screenshot({ path: "test-results/supply-network-failure.png" });
  await source.press("Enter");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "0 / 500",
  );
  await expect(page.locator(".fault-list li")).toHaveCount(0);
});

test("connection links support keyboard toggles and the phone diagram does not overflow the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  const line = page.locator(
    'g[data-connection-id="F-01-B-01"] .supply-wire-hit',
  );
  await line.press("Enter");
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "120 / 500",
  );
  await expect(line).toHaveAttribute("aria-pressed", "true");
  await line.press("Space");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
});

test("generated network has transformers and a branch view that leaves total impact unchanged", async ({
  page,
}) => {
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page
    .getByText("Create a different practice network (optional)", {
      exact: true,
    })
    .click();
  await page
    .getByText("Adjust supply layout and customer assumptions", { exact: true })
    .click();
  await page
    .getByLabel("Minimum service connections per customer group", {
      exact: true,
    })
    .fill("20");
  await page
    .getByLabel("Maximum service connections per customer group", {
      exact: true,
    })
    .fill("20");
  await page
    .getByRole("button", { name: "Create exercise network", exact: true })
    .click();
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "0 / 240",
  );
  await expect(
    page.locator('.supply-equipment[data-kind="TRANSFORMER"]'),
  ).toHaveCount(2);
  await page.locator('.supply-equipment[data-asset-id="G-T-1-1"]').click();
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "60 / 240",
  );
  await page
    .getByRole("combobox", { name: "Area to view", exact: true })
    .selectOption("G-F-2");
  await expect(
    page.locator('.supply-equipment[data-asset-id="G-T-1-1"]'),
  ).toHaveCount(0);
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "60 / 240",
  );
  await page
    .getByRole("combobox", { name: "Area to view", exact: true })
    .selectOption("ALL");
  await expect(page.locator(".supply-equipment")).toHaveCount(19);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page
    .getByRole("button", { name: "View network and faults", exact: true })
    .click();
  await page.screenshot({ path: "test-results/supply-network-generated.png" });
});

test("failed calculation clears earlier impact and supply explanations", async ({
  page,
}) => {
  await page.route("**/simulate/outage", async (route) => {
    if (route.request().postDataJSON().faults.length) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          message: "Outage calculation unavailable. Please retry.",
        }),
      });
    } else await route.continue();
  });
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page.locator('.supply-equipment[data-asset-id="F-02"]').click();
  await expect(page.getByRole("alert")).toContainText(
    "Outage calculation unavailable",
  );
  await expect(page.locator(".metric-state strong")).toHaveText(
    "Result unavailable",
  );
  await expect(page.locator(".metric-grid strong").first()).toHaveText("— / —");
  await expect(
    page.getByRole("region", { name: "Supply reasoning", exact: true }),
  ).not.toContainText("Supply path:");
  await expect(
    page.locator('.supply-equipment[data-asset-id="F-02"]'),
  ).toHaveAttribute("data-status", "UNKNOWN");
});

test("largest generated network stays bounded and supports whole-network source failure", async ({
  page,
}) => {
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page
    .getByText("Create a different practice network (optional)", {
      exact: true,
    })
    .click();
  await page
    .getByText("Adjust supply layout and customer assumptions", { exact: true })
    .click();
  await page
    .getByLabel("Main supply branches (feeders)", { exact: true })
    .fill("6");
  await page
    .getByLabel("Local transformers per supply branch", { exact: true })
    .fill("4");
  await page
    .getByLabel("Customer groups per transformer", { exact: true })
    .fill("10");
  await page
    .getByLabel("Maximum service connections per customer group", {
      exact: true,
    })
    .fill("10");
  await page
    .getByRole("button", { name: "Create exercise network", exact: true })
    .click();
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "0 / 2,400",
  );
  await expect(page.locator(".supply-equipment")).toHaveCount(46);
  await page
    .getByRole("combobox", { name: "Area to view", exact: true })
    .selectOption("ALL");
  await expect(page.locator(".supply-equipment")).toHaveCount(271);
  await page
    .locator('.supply-equipment[data-asset-id="G-SS-01"]')
    .press("Enter");
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "2,400 / 2,400",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
});
