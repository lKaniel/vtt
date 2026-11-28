// The GM's new token defaults, in the game settings: what new actors and
// tokens start with, and one button that sets them on all of them.

import { expect, test } from '../support/fixtures.ts';
import { GM, atTable } from '../support/table.ts';

test('the GM picks the new token defaults and sets them on every actor', async ({ page }) => {
  await atTable(page, GM);
  await page.getByRole('button', { name: 'Settings' }).click();
  const defaults = page.getByRole('group', { name: 'New tokens' });
  await defaults.getByRole('combobox', { name: 'Bars show' }).click();
  await page.getByRole('option', { name: 'While selected' }).click();
  await expect(defaults.getByRole('combobox', { name: 'Bars show' })).toHaveText('While selected');
  await defaults.getByRole('button', { name: 'Set on every token now' }).click();
  const bram = () => page.evaluate(() => vtt.doc('actors', 'bram'));
  await expect.poll(async () => (await bram())?.displayBars).toBe('control');
  expect(await bram()).toMatchObject({ displayName: 'owner', ownership: { default: 'none' } });
});
