const { test, expect } = require('@playwright/test');

const MONTHS = 12; // the slider counts months
let problems;

// Every test runs on a fake clock, so "ten seconds" is exact and instant.
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('console', m => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
  page.on('pageerror', e => problems.push(e.message));
  page.on('response', r => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
  await page.goto('/');
  await page.clock.pauseAt(new Date('2026-06-15T12:01:00'));
});
test.afterEach(() => expect(problems).toEqual([]));

const seconds = (page, n) => page.clock.runFor(n * 1000);
const setAge = (page, years) => page.locator('#age').fill(String(years * MONTHS));
const ageInMonths = async page => Number(await page.locator('#age').inputValue());
const choose = (page, group, unit) =>
  page.getByRole('group', { name: group }).getByText(unit, { exact: true }).click();
const pause = page => page.locator('#clock').click();

// Where a wedge starts and ends, in turns clockwise from 12 o'clock.
async function wedge(page, selector) {
  const d = await page.locator(selector).first().getAttribute('d');
  if (!d) return null;
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number);
  const turn = (x, y) => (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
  const from = turn(n[2], n[3]);
  const to = turn(n.at(-2), n.at(-1)) || 1;
  return { from, to, size: to - from };
}
const handTurn = async page =>
  Number((await page.locator('#hand').getAttribute('transform')).match(/[\d.]+/)[0]) / 360;

async function birthDate(page, date) {
  await page.getByText('Personalize').click();
  await page.getByLabel('Your birth date').fill(date);
}
async function addEvent(page, name, start, end = '') {
  await page.getByLabel('Life event', { exact: true }).fill(name);
  await page.getByLabel('Start', { exact: true }).fill(start);
  await page.getByLabel('End (optional)').fill(end);
  await page.getByRole('button', { name: 'Add event' }).click();
}

test('credits the original designer', async ({ page }) => {
  await expect(page.getByText('Concept and original design by Jacob Reed')).toBeVisible();
});

test('the whole circle is the life so far, the green slice is one unit of it', async ({ page }) => {
  await pause(page);
  for (const age of [5, 30, 60]) {
    await setAge(page, age);
    await expect(page.locator('#ageText')).toHaveText(`${age} years old`);
    await expect(page.locator('#caption')).toHaveText(`One year is 1/${age} of this life`);
    const slice = await wedge(page, '#slice');
    expect(slice.from).toBeCloseTo(0, 4);
    expect(slice.size).toBeCloseTo(1 / age, 4);
  }
  await choose(page, 'Highlighted slice', 'month');
  await expect(page.locator('#caption')).toHaveText('One month is 1/720 of this life');
  expect((await wedge(page, '#slice')).size).toBeCloseTo(1 / 720, 4);
});

test('a unit longer than the life fills the circle', async ({ page }) => {
  await pause(page);
  await setAge(page, 0);
  await expect(page.locator('#caption')).toHaveText('One year is longer than this life');
  expect((await wedge(page, '#slice')).size).toBeGreaterThan(0.999);
});

test('one second adds one chosen unit to the age, the text and the slider', async ({ page }) => {
  await setAge(page, 10);
  await seconds(page, 6.1);
  await expect(page.locator('#ageText')).toHaveText('10 years 6 months old');
  expect(await ageInMonths(page)).toBe(126);

  await setAge(page, 10);
  await choose(page, 'One second', 'year');
  await seconds(page, 5.1);
  await expect(page.locator('#ageText')).toHaveText('15 years old');

  await setAge(page, 10);
  await choose(page, 'One second', 'day');
  await seconds(page, 3.1);
  await expect(page.locator('#ageText')).toHaveText('10 years 3 days old');
});

test('the green slice shrinks as time runs but always starts at 12 o’clock', async ({ page }) => {
  await setAge(page, 5);
  const before = await wedge(page, '#slice');
  await seconds(page, 60);
  const after = await wedge(page, '#slice');
  expect(after.from).toBeCloseTo(0, 4);
  expect(before.size).toBeCloseTo(1 / 5, 2);
  expect(after.size).toBeCloseTo(1 / 10, 2);
});

test('one lap is the whole life, so the hand slows with age', async ({ page }) => {
  const turnIn = async (age, n) => {
    await setAge(page, age);
    await seconds(page, n);
    return handTurn(page);
  };
  // One month per second: a month is 1/120 of the life at 10 and 1/720 at 60.
  const young = await turnIn(10, 1);
  const old = await turnIn(60, 1);
  expect(young).toBeCloseTo(1 / 120, 3);
  expect(old).toBeCloseTo(1 / 720, 3);
  expect(young / old).toBeGreaterThan(5);

  // Within one run it slows by itself, because the life keeps growing.
  const first = await turnIn(5, 10);
  await seconds(page, 40);
  const fifty = await handTurn(page);
  await seconds(page, 10);
  expect((await handTurn(page)) - fifty).toBeLessThan(first * 0.7);
});

test('moving the slider restarts the hand, holding it stops time', async ({ page }) => {
  await seconds(page, 5);
  expect(await handTurn(page)).toBeGreaterThan(0.01);
  await setAge(page, 20);
  expect(await handTurn(page)).toBe(0);

  await page.locator('#age').hover();
  await page.mouse.down();
  const held = await page.locator('#ageText').textContent();
  await seconds(page, 5);
  await expect(page.locator('#ageText')).toHaveText(held);
  expect(await handTurn(page)).toBe(0);
  await page.mouse.up();
  await seconds(page, 5);
  await expect(page.locator('#ageText')).not.toHaveText(held);
});

test('the age keeps growing past 73', async ({ page }) => {
  await setAge(page, 73);
  await choose(page, 'One second', 'year');
  await seconds(page, 7.1);
  await expect(page.locator('#ageText')).toHaveText('80 years old');
  await expect(page.locator('#oldest')).toHaveText('80');
});

test('the disc pauses and resumes by mouse and keyboard', async ({ page }) => {
  await pause(page);
  await expect(page.locator('#clock')).toHaveAttribute('aria-pressed', 'true');
  const stopped = await handTurn(page);
  await seconds(page, 5);
  expect(await handTurn(page)).toBe(stopped);
  await page.locator('#clock').press('Space');
  await expect(page.locator('#clock')).toHaveAttribute('aria-pressed', 'false');
  await seconds(page, 5);
  expect(await handTurn(page)).toBeGreaterThan(stopped);
});

test('a birth date sets the age, a bad one explains itself', async ({ page }) => {
  await pause(page);
  await birthDate(page, '1996-06-15');
  await expect(page.locator('#ageText')).toHaveText('30 years old');
  await page.getByLabel('Your birth date').fill('2030-01-01');
  await expect(page.locator('#birthError')).toHaveText('Pick a date between 1900 and today.');
  await expect(page.locator('#ageText')).toHaveText('30 years old');
});

test('an event is a wedge from its start age to its end age, shrinking as life grows', async ({ page }) => {
  await pause(page);
  await birthDate(page, '1996-06-15');
  await addEvent(page, 'School', '2002-06-15', '2014-06-15'); // age 6 to 18
  let w = await wedge(page, '#events path');
  expect(w.from).toBeCloseTo(6 / 30, 3);
  expect(w.to).toBeCloseTo(18 / 30, 3);
  await expect(page.locator('#legend li')).toContainText('School, 40%');

  await setAge(page, 60);
  w = await wedge(page, '#events path');
  expect(w.from).toBeCloseTo(6 / 60, 3);
  expect(w.to).toBeCloseTo(18 / 60, 3);

  await setAge(page, 5);
  expect(await wedge(page, '#events path')).toBeNull();
  await expect(page.locator('#legend li')).toContainText('not yet at this age');
});

test('an event with no end is still going, and can be removed', async ({ page }) => {
  await pause(page);
  await birthDate(page, '1996-06-15');
  await addEvent(page, 'My city', '2011-06-15'); // from age 15
  for (const age of [30, 60]) {
    await setAge(page, age);
    const w = await wedge(page, '#events path');
    expect(w.from).toBeCloseTo(15 / age, 3);
    expect(w.to).toBeCloseTo(1, 3);
  }
  await page.getByRole('button', { name: 'Remove My city' }).click();
  await expect(page.locator('#legend li')).toHaveCount(0);
  await expect(page.locator('#events path')).toHaveCount(0);
});

test('events that cannot be placed say why', async ({ page }) => {
  const error = page.locator('#eventError');
  await page.getByText('Personalize').click();
  await addEvent(page, 'School', '2002-06-15');
  await expect(error).toHaveText('Set your birth date first.');
  await page.getByLabel('Your birth date').fill('1996-06-15');
  await addEvent(page, 'School', '2002-06-15', '2001-06-15');
  await expect(error).toHaveText('The end must be after the start.');
  await addEvent(page, 'Old war', '1980-01-01', '1985-01-01');
  await expect(error).toHaveText('This ended before your birth date.');
  await expect(page.locator('#legend li')).toHaveCount(0);
});

test('an event name is shown as plain text', async ({ page }) => {
  await birthDate(page, '1996-06-15');
  await addEvent(page, '<b>x</b>', '2002-06-15');
  await expect(page.locator('#legend li')).toContainText('<b>x</b>');
});

test('both sides of every finding are the same share, just before that age', async ({ page }) => {
  const rows = page.locator('#findings li');
  await expect(rows).toHaveCount(3);
  const expected = [[5, 60, 1 / 60], [10, 50, 1 / 10], [8, 40, 1 / 4]];
  for (const [i, [young, old, share]] of expected.entries()) {
    for (const [side, age] of [[0, young], [1, old]]) {
      await rows.nth(i).getByRole('button').nth(side).click();
      await expect(page.locator('#ageText')).toHaveText(`${age} years old`);
      await expect(page.locator('#clock')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#caption')).toContainText(`is 1/${1 / share} of this life`);
      const w = await wedge(page, '#period');
      expect(w.from).toBeCloseTo(1 - share, 4); // ends at 12 o'clock, the age itself
      expect(w.to).toBeCloseTo(1, 4);
    }
  }
});

test('a finding holds still, offers its other side and ends when time runs again', async ({ page }) => {
  await page.getByRole('button', { name: 'A month at 5', exact: true }).click();
  await seconds(page, 5);
  await expect(page.locator('#ageText')).toHaveText('5 years old');
  await page.getByRole('button', { name: 'Compare with a year at 60' }).click();
  await expect(page.locator('#ageText')).toHaveText('60 years old');
  await pause(page); // resume
  expect(await wedge(page, '#period')).toBeNull();
  expect((await wedge(page, '#slice')).size).toBeCloseTo(1 / 60, 3);
  await expect(page.locator('#compare')).toBeHidden();
});

test('works from the keyboard with a visible focus ring', async ({ page }) => {
  await page.keyboard.press('Tab');
  await expect(page.locator('#age')).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.locator('#ageText')).toHaveText('73 years old');
  await page.keyboard.press('Tab');
  await expect(page.locator('#clock')).toBeFocused();
  expect(await page.locator('#clock').evaluate(e => getComputedStyle(e).outlineStyle)).toBe('solid');
});

test('reduced motion: the hand steps once a second instead of sweeping', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setAge(page, 5);
  await seconds(page, 0.5);
  expect(await handTurn(page)).toBe(0);
  await seconds(page, 0.6);
  expect(await handTurn(page)).toBeGreaterThan(0);
});

for (const width of [320, 390, 1200]) {
  test(`fits ${width} px without sideways scrolling`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await birthDate(page, '1996-06-15');
    await addEvent(page, 'A rather long name for a life event to fit in', '2002-06-15');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const box = await page.locator('#clock').boundingBox();
    expect(box.width).toBeGreaterThan(width === 1200 ? 420 : width * 0.8);
  });
}
