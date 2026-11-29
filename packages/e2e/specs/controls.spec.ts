// Every field a person can type in, pick from or slide has a name a screen
// reader reads out, and on a touch screen the fields are big enough for a
// finger, with text a phone does not zoom in on.

import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/fixtures.ts';
import { screenOf } from '../support/map.ts';
import { GM, atTable } from '../support/table.ts';

const FIELDS = 'input:not([type=hidden]), textarea, [role=combobox], [role=slider], [role=switch], [role=checkbox]';

/** Each visible field in `scope` that has no accessible name, as its HTML. */
async function unnamed(scope: Locator): Promise<string[]> {
  const missing: string[] = [];
  for (const field of await scope.locator(FIELDS).all()) {
    if (!(await field.isVisible())) continue;
    try {
      await expect(field).toHaveAccessibleName(/\S/, { timeout: 500 });
    } catch {
      missing.push((await field.evaluate((el) => el.outerHTML)).slice(0, 120));
    }
  }
  return missing;
}

async function openBramsSheet(page: Page): Promise<Locator> {
  const bram = await screenOf(page, 650, 650);
  await page.mouse.click(bram.x, bram.y);
  await page.keyboard.press('c');
  const sheet = page.getByRole('region', { name: "Bram's character sheet" });
  await expect(sheet).toBeVisible();
  return sheet;
}

test("every field on the sheet in edit mode, in the side panel's tabs and in the settings has a name", async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 1366, height: 768 });
  await atTable(page, GM);
  const sheet = await openBramsSheet(page);
  await sheet.getByRole('switch', { name: /^Edit mode/ }).click();
  for (const tab of ['Details', 'Inventory', 'Features', 'Spells', 'Effects', 'Token']) {
    await sheet.getByRole('tab', { name: tab, exact: true }).click();
    expect(await unnamed(sheet), `sheet tab ${tab}`).toEqual([]);
  }
  await page.keyboard.press('Escape');

  const panel = page.locator('aside.chat');
  for (const tab of ['Adventure log', 'Actors', 'Compendium', 'Scenes', 'Players']) {
    await panel.getByRole('tab', { name: tab }).click();
    expect(await unnamed(panel), `side panel tab ${tab}`).toEqual([]);
  }

  await page.getByRole('button', { name: 'Settings' }).click();
  expect(await unnamed(page.getByRole('dialog')), 'settings').toEqual([]);

  // The fog brush and the time of day, the GM's sliders.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Fog and daylight' }).click();
  expect(await unnamed(page.locator('.map-tools')), 'map tools').toEqual([]);
});

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('text fields are a finger high and their text is big enough that a phone does not zoom in', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await atTable(page, GM);
    const box = page.getByRole('textbox', { name: /^Message or/ });
    await expect(box).toBeVisible();
    const look = await box.evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      font: parseFloat(getComputedStyle(el).fontSize),
    }));
    expect(look.height).toBeGreaterThanOrEqual(40);
    expect(look.font).toBeGreaterThanOrEqual(16);
  });
});
