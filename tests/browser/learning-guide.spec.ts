import { expect, test } from "@playwright/test";

test("beginner can read the terms and reach the starter exercise on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#simulation");
  const guide = page.getByRole("region", {
    name: "Beginner guide",
    exact: true,
  });
  await guide
    .getByText("New to electricity networks? Start here", { exact: true })
    .click();
  await expect(
    guide.getByRole("heading", { name: "Your first exercise", exact: true }),
  ).toBeVisible();
  await expect(guide.getByText("Feeder", { exact: true }).last()).toBeVisible();
  await expect(guide).toContainText(
    "100 accounts interrupted for 30 minutes = 3,000 connection-minutes",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
  await guide
    .getByRole("button", { name: "Choose a scenario", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Scenario settings", exact: true }),
  ).toBeFocused();
  await expect(page).toHaveURL(/#simulation$/);
  await page
    .getByRole("combobox", { name: "Incident preset", exact: true })
    .selectOption({ label: "Single feeder fault" });
  await expect(page.locator(".metric-grid strong").first()).toHaveText(
    "350 / 500",
  );
  await guide
    .getByRole("button", { name: "View network and faults", exact: true })
    .click();
  await expect(
    page.getByRole("region", {
      name: "Manual incident investigation",
      exact: true,
    }),
  ).toBeFocused();
  await guide
    .getByRole("button", { name: "Plan repairs", exact: true })
    .click();
  const recovery = page.getByRole("region", {
    name: "Recovery planning",
    exact: true,
  });
  await expect(recovery).toBeFocused();
  await recovery
    .getByRole("button", { name: "Compare recovery plans", exact: true })
    .click();
  await expect(
    recovery.getByRole("table", {
      name: "Recovery policy comparison",
      exact: true,
    }),
  ).toBeVisible();
});

test("bulk repair time clearly updates individually edited durations", async ({
  page,
}) => {
  await page.goto("/#simulation");
  await page
    .getByRole("combobox", { name: "Incident preset", exact: true })
    .selectOption({ label: "Independent feeder faults" });
  await page
    .getByText("Adjust individual repair durations", { exact: true })
    .click();
  await page
    .getByRole("spinbutton", { name: "Repair F-01 (minutes)", exact: true })
    .fill("30");
  await page
    .getByRole("spinbutton", { name: /Repair time for all selected faults/ })
    .fill("45");
  await expect(
    page.getByRole("spinbutton", {
      name: "Repair F-01 (minutes)",
      exact: true,
    }),
  ).toHaveValue("45");
  await expect(
    page.getByRole("spinbutton", {
      name: "Repair F-02 (minutes)",
      exact: true,
    }),
  ).toHaveValue("45");
});
