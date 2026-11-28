// From a GM's playtest: long dialogs keep their close button in reach, the
// side panel widens by its edge, the scene picker stays clear of the fight
// controls.

import { expect, test } from '../support/fixtures.ts';
import { screenOf } from '../support/map.ts';
import { GM, atTable } from '../support/table.ts';

test('a long dialog keeps its close button in view as it scrolls', async ({ page }) => {
  await atTable(page, GM);
  const p = await screenOf(page, 650, 650);
  await page.mouse.click(p.x, p.y);
  await page.keyboard.press('c');
  const sheet = page.getByRole('region', { name: "Bram's character sheet" });
  await sheet.getByRole('button', { name: 'Edit Longsword' }).first().click();
  const editor = page.getByRole('dialog', { name: /Longsword/ });
  await page.setViewportSize({ width: 1024, height: 400 });
  await editor.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  const close = editor.getByRole('button', { name: 'Close' });
  await expect(close).toBeInViewport();
  await close.click();
  await expect(editor).toHaveCount(0);
});

test('the side panel widens by dragging its left edge, and stays that wide', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await atTable(page, GM);
  const panel = page.locator('aside.chat');
  const before = (await panel.boundingBox())!;
  const edge = (await page.getByRole('separator', { name: 'Drag to widen the panel' }).boundingBox())!;
  await page.mouse.move(edge.x + edge.width / 2, edge.y + 200);
  await page.mouse.down();
  await page.mouse.move(edge.x - 150, edge.y + 200, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await panel.boundingBox())!.width).toBeGreaterThan(before.width + 100);
  await page.reload();
  await expect
    .poll(async () => (await page.locator('aside.chat').boundingBox())?.width)
    .toBeGreaterThan(before.width + 100);
});

test('the scene picker shows the scene you are on and never covers the fight controls', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await atTable(page, GM);
  await page.getByRole('tab', { name: 'Scenes' }).click();
  await page.getByRole('button', { name: 'New scene' }).click();
  const settings = page.getByRole('dialog');
  await settings.getByRole('textbox', { name: 'Name', exact: true }).fill('A cellar under the old mill by the river');
  await settings.getByRole('button', { name: 'Close' }).click();
  const nav = page.getByRole('navigation', { name: 'Scenes' });
  const picker = nav.getByRole('button', { name: /A cellar under/ });
  await expect(picker).toHaveAttribute('title', 'A cellar under the old mill by the river');
  const start = (await page.getByRole('button', { name: 'Start combat' }).boundingBox())!;
  const box = (await nav.boundingBox())!;
  const apart =
    box.x + box.width <= start.x ||
    start.x + start.width <= box.x ||
    box.y + box.height <= start.y ||
    start.y + start.height <= box.y;
  expect(apart).toBe(true);
  await picker.click();
  await page
    .locator('[data-radix-popper-content-wrapper]')
    .getByRole('button', { name: /Crossroads/ })
    .click();
  await expect(page.getByRole('banner')).toContainText('Crossroads');
});
