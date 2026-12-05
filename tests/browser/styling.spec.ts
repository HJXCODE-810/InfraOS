import { expect, test } from "@playwright/test";

test("simulation actions remain usable on desktop and phone without page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/#simulation");
  await expect(page.locator(".metric-state strong")).toHaveText("Healthy");
  await page.screenshot({ path: "test-results/simulation-desktop.png" });
  await expect(
    page.getByRole("region", { name: "Synthetic supply schematic" }),
  ).toHaveAttribute("data-ready", "true");
  await page
    .locator(".section-heading")
    .evaluate((element) => element.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: "test-results/workspace-refined.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(
    page.getByRole("button", { name: "View network and faults", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/simulation-mobile.png" });
  const screening = page.getByRole("region", {
    name: "Automatic contingency screening",
  });
  await screening
    .getByRole("button", { name: "Run complete pre-analysis" })
    .click();
  await expect(
    screening.getByText(/13 scenarios and 39 recovery plans evaluated/),
  ).toBeVisible();
  await screening.screenshot({ path: "test-results/screening-styled.png" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
  await screening
    .getByRole("button", { name: "Open scenario" })
    .first()
    .click();
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "500 / 500",
  );
});
