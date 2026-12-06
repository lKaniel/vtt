// Campaign items: the GM makes an item once in the Compendium's Homebrew and
// drags it onto any sheet, or keeps one made on a sheet by saving it to the
// compendium, instead of making it again on every creature.

import type { Page } from '@playwright/test';
import { expect, test } from '../support/fixtures.ts';
import { screenOf } from '../support/map.ts';
import { GM, atTable } from '../support/table.ts';

// CI runners are a few times slower than a desk: each test makes, edits and gives an item.
test.describe.configure({ timeout: 150_000 });
test.use({ viewport: { width: 1700, height: 950 } });
test.beforeEach(async ({ page }) => {
  // The sheet opens beside the side panel, as if the GM had put it there last time.
  await page.addInitScript(() =>
    localStorage.setItem('vtt:window-sheet', JSON.stringify({ x: 560, y: 10, w: 600, h: 600 })),
  );
});

async function selectOrrin(page: Page) {
  const p = await screenOf(page, 750, 650);
  await page.mouse.click(p.x, p.y);
}

async function openOrrin(page: Page) {
  await selectOrrin(page);
  await page.keyboard.press('c');
  const sheet = page.getByRole('region', { name: "Orrin's character sheet" });
  await expect(sheet).toBeVisible();
  return sheet;
}

const homebrew = (page: Page, id: string) => page.evaluate((id) => vtt.docs('homebrew').find((d) => d.id === id), id);

test('the GM makes a campaign item and gives it from the Compendium', async ({ page }) => {
  await atTable(page, GM);
  await selectOrrin(page);
  await page.getByRole('tab', { name: 'Compendium' }).click();
  await page.getByRole('button', { name: 'Homebrew' }).click();
  await page.getByRole('textbox', { name: 'New item name' }).fill('Moon Lantern');
  await page.getByRole('button', { name: 'New item', exact: true }).click();
  const editor = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Moon Lantern' }) });
  await editor.getByRole('button', { name: 'More' }).first().click();
  await editor.getByRole('button', { name: 'More' }).first().click();
  await editor.getByRole('button', { name: 'Save item' }).click();
  await expect.poll(async () => (await homebrew(page, 'moon-lantern'))?.item).toMatchObject({ weight: 2 });

  await page.getByRole('button', { name: 'Homebrew' }).click();
  await page.getByRole('button', { name: 'Gear', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search gear…' }).fill('moon lantern');
  // Like any book item (dragging it is covered in compendium.spec): open it and give it to the selected Orrin.
  await page.getByRole('listitem').filter({ hasText: 'Moon Lantern' }).first().click();
  await page.getByRole('button', { name: 'Give to Orrin' }).click();
  await expect
    .poll(() => page.evaluate(() => vtt.token('orrin')?.inventory?.map((e) => e.item)))
    .toContain('moon-lantern');
});

test('the GM saves an item made on a sheet to the compendium', async ({ page }) => {
  await atTable(page, GM);
  const sheet = await openOrrin(page);
  await sheet.getByRole('tab', { name: 'Inventory' }).click();
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  await sheet.getByRole('button', { name: 'New item' }).click();
  const editor = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: /^Item:/ }) });
  await editor.getByRole('textbox', { name: 'Name' }).fill('Glass Key');
  await editor.getByRole('button', { name: 'Save to compendium' }).click();
  await expect(editor.getByRole('status')).toHaveText(/Glass Key/);
  await expect.poll(async () => (await homebrew(page, 'glass-key'))?.name).toBe('Glass Key');
});
