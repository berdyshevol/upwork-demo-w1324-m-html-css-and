import { test, expect, type Page } from "@playwright/test";

const LIFE = 90;

async function setAge(page: Page, age: number) {
  await page.getByLabel("Age slider").fill(String(age));
  await expect(page.getByTestId("age-readout")).toHaveText(String(age));
}

async function handAngle(page: Page): Promise<number> {
  return Number(await page.getByTestId("clock-hand").getAttribute("data-angle"));
}

/** Total degrees the hand travels in `ms` milliseconds (handles wrap-around). */
async function sweepOver(page: Page, ms: number): Promise<number> {
  const start = await handAngle(page);
  await page.waitForTimeout(ms);
  const end = await handAngle(page);
  return (end - start + 360) % 360;
}

function localIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function isoYearsAgo(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return localIso(d);
}

async function addEvent(page: Page, label: string, age: number) {
  await page.getByLabel("Event name").fill(label);
  await page.getByLabel("Event age").fill(String(age));
  await page.getByRole("button", { name: "Add event" }).click();
}

test("AC1: dragging age from 10 to 60 slows the hand's sweep and fills more of the arc", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("life-circle")).toBeVisible();

  await setAge(page, 10);
  await expect(page.locator('[data-testid="year-seg"][data-filled="true"]')).toHaveCount(10);
  const fast = await sweepOver(page, 800);

  await setAge(page, 60);
  await expect(page.locator('[data-testid="year-seg"][data-filled="true"]')).toHaveCount(60);
  const slow = await sweepOver(page, 800);

  expect(fast).toBeGreaterThan(0);
  expect(slow).toBeGreaterThan(0);
  // Speed is inversely proportional to age: 6x slower at 60 than at 10.
  expect(fast / slow).toBeGreaterThan(3);
  await expect(page.locator('[data-testid="year-seg"]')).toHaveCount(LIFE);
});

test("AC2: slider and birth-date input stay mutually consistent", async ({ page }) => {
  await page.goto("/");
  await setAge(page, 40);
  await expect(page.getByLabel("Birth date")).toHaveValue(isoYearsAgo(40));

  await page.getByLabel("Birth date").fill(isoYearsAgo(25));
  await expect(page.getByLabel("Age slider")).toHaveValue("25");
  await expect(page.getByTestId("age-readout")).toHaveText("25");
  await expect(page.locator('[data-testid="year-seg"][data-filled="true"]')).toHaveCount(25);

  // Edge: a birth date in the future is rejected and the slider keeps its value.
  const future = new Date();
  future.setFullYear(future.getFullYear() + 2);
  await page.getByLabel("Birth date").fill(localIso(future));
  await expect(page.getByTestId("birth-error")).toBeVisible();
  await expect(page.getByLabel("Age slider")).toHaveValue("25");
});

test("AC3: adding an event places a correctly-positioned colored wedge", async ({ page }) => {
  await page.goto("/");
  await setAge(page, 40);
  await addEvent(page, "Started college", 18);

  const wedge = page.locator('[data-testid="event-wedge"][data-label="Started college"]');
  await expect(wedge).toHaveCount(1);
  await expect(wedge).toHaveAttribute("data-age", "18");
  // 18 of 90 years = 72 degrees clockwise from 12 o'clock.
  expect(Number(await wedge.getAttribute("data-start-angle"))).toBeCloseTo(72, 1);
  const fill = await wedge.getAttribute("fill");
  expect(fill).toMatch(/^#[0-9a-f]{6}$/i);

  // Geometric check: wedge centre sits right of and above the circle centre (72° is ~2 o'clock).
  const circle = await page.getByTestId("life-circle").boundingBox();
  const wb = await wedge.boundingBox();
  expect(circle && wb).toBeTruthy();
  const cx = circle!.x + circle!.width / 2;
  const cy = circle!.y + circle!.height / 2;
  const wx = wb!.x + wb!.width / 2;
  const wy = wb!.y + wb!.height / 2;
  expect(wx).toBeGreaterThan(cx);
  expect(wy).toBeLessThan(cy);

  await expect(page.getByTestId("event-list")).toContainText("Started college");
  await expect(page.getByTestId("event-list")).toContainText("18");

  // A later-life event lands in the lower-left quadrant (70/90 → 280°).
  await addEvent(page, "Retired to the coast", 70);
  const w2 = page.locator('[data-testid="event-wedge"][data-label="Retired to the coast"]');
  const b2 = await w2.boundingBox();
  expect(b2!.x + b2!.width / 2).toBeLessThan(cx);

  // Edge: empty name is rejected, no wedge added.
  await page.getByLabel("Event name").fill("");
  await page.getByRole("button", { name: "Add event" }).click();
  await expect(page.getByTestId("event-error")).toBeVisible();
  await expect(page.locator('[data-testid="event-wedge"]')).toHaveCount(2);
});

test("AC4: copying the URL into a fresh tab reproduces age and events", async ({ page, browser }) => {
  await page.goto("/");
  await setAge(page, 40);
  await addEvent(page, "Started college", 18);
  await addEvent(page, "First child", 32);
  await expect(page).toHaveURL(/age=40/);
  const url = page.url();

  // Reload restores state.
  await page.reload();
  await expect(page.getByTestId("age-readout")).toHaveText("40");
  await expect(page.locator('[data-testid="event-wedge"]')).toHaveCount(2);

  // Fresh context (no shared storage) restores it from the URL alone.
  const ctx = await browser.newContext();
  const fresh = await ctx.newPage();
  await fresh.goto(url);
  await expect(fresh.getByTestId("age-readout")).toHaveText("40");
  await expect(fresh.getByLabel("Age slider")).toHaveValue("40");
  await expect(fresh.locator('[data-testid="year-seg"][data-filled="true"]')).toHaveCount(40);
  await expect(fresh.locator('[data-testid="event-wedge"][data-label="Started college"]')).toHaveAttribute("data-age", "18");
  await expect(fresh.locator('[data-testid="event-wedge"][data-label="First child"]')).toHaveAttribute("data-age", "32");
  await ctx.close();
});

test("AC5: findings cycler steps through each seeded comparison without error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");

  const panel = page.getByTestId("finding");
  await expect(page.getByTestId("finding-index")).toHaveText("1 / 3");
  const seen = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const title = (await panel.getByRole("heading").textContent()) ?? "";
    expect(title.length).toBeGreaterThan(5);
    seen.add(title);
    await page.getByRole("button", { name: "Next finding" }).click();
  }
  expect(seen.size).toBe(3);
  // Wrapped back to the first.
  await expect(page.getByTestId("finding-index")).toHaveText("1 / 3");
  await page.getByRole("button", { name: "Previous finding" }).click();
  await expect(page.getByTestId("finding-index")).toHaveText("3 / 3");
  await expect(panel).toContainText("summer");
  expect(errors).toEqual([]);
});

test("Edge: malformed URL state falls back to defaults without crashing", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?age=banana&ev=%7Bnot-json");
  await expect(page.getByTestId("life-circle")).toBeVisible();
  await expect(page.getByTestId("age-readout")).toHaveText("30");
  await expect(page.locator('[data-testid="event-wedge"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Edge: time-speed toggle changes the sweep rate at a fixed age", async ({ page }) => {
  await page.goto("/");
  await setAge(page, 20);
  await page.getByRole("button", { name: "1×" }).click();
  const normal = await sweepOver(page, 800);
  await page.getByRole("button", { name: "4×" }).click();
  const quick = await sweepOver(page, 800);
  expect(quick / normal).toBeGreaterThan(2.5);
});
