// Changing spells: the GM edits Orrin's book Burning Hands on his sheet
// (his own copy: a wider cone, cast with Wisdom), and makes a campaign
// spell with an area in the Compendium's Homebrew.

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../support/fixtures.ts';
import { screenOf } from '../support/map.ts';
import { GM, atTable } from '../support/table.ts';

const ORRIN: [number, number] = [750, 650];

/** What the test reads back from Orrin's file. */
interface Saved {
  own?: { spells?: { area?: { size: number } }[] };
  stats?: { spellAbilities?: Record<string, string> };
}

async function openOrrin(page: Page) {
  const p = await screenOf(page, ...ORRIN);
  await page.mouse.click(p.x, p.y);
  await page.keyboard.press('c');
  const sheet = page.getByRole('region', { name: "Orrin's character sheet" });
  await expect(sheet).toBeVisible();
  return sheet;
}

test('the GM changes a book spell on a sheet: a wider cone, cast with Wisdom', async ({ page, server }) => {
  await atTable(page, GM);
  const sheet = await openOrrin(page);
  await sheet.getByRole('tab', { name: 'Spells' }).click();
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  await sheet.getByRole('button', { name: 'Edit Burning Hands' }).click();
  const editor = page.getByRole('dialog', { name: /Burning Hands/ });
  await expect(editor).toContainText('Your own copy of this spell');
  await editor.getByRole('combobox', { name: 'Cast with' }).click();
  await page.getByRole('option', { name: 'Wisdom' }).click();
  await editor.getByRole('tab', { name: 'Reach' }).click();
  await expect(editor.getByRole('combobox', { name: 'Area of effect' })).toHaveText('Cone');
  await editor.getByRole('textbox', { name: 'Size (ft)' }).fill('30');
  await editor.getByRole('textbox', { name: 'Size (ft)' }).press('Tab');
  await expect
    .poll(async () => {
      const orrin = JSON.parse(await readFile(join(server.gameDir, 'actors', 'orrin.json'), 'utf8')) as Saved;
      return [orrin.own?.spells?.[0]?.area?.size, orrin.stats?.spellAbilities?.['burning-hands']];
    })
    .toEqual([30, 'wis']);
  await editor.getByRole('tab', { name: 'Basics' }).click();
  await editor.getByRole('button', { name: 'Back to the book version' }).click();
  await expect(editor).toBeHidden();
});

test('the GM makes a campaign spell with a sphere and a Dexterity save for half', async ({ page }) => {
  await atTable(page, GM);
  await page.getByRole('tab', { name: 'Compendium' }).click();
  await page.getByRole('button', { name: 'Homebrew' }).click();
  await page.getByRole('textbox', { name: 'New spell name' }).fill('Ember Rain');
  await page.getByRole('button', { name: 'New spell', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Ember Rain' });
  await editor.getByRole('tab', { name: 'Reach' }).click();
  await editor.getByRole('combobox', { name: 'Area of effect' }).click();
  await page.getByRole('option', { name: /Sphere/ }).click();
  await editor.getByRole('tab', { name: 'Roll' }).click();
  await editor.getByRole('combobox', { name: 'Lands with' }).click();
  await page.getByRole('option', { name: 'DEX saving throw' }).click();
  await editor.getByRole('button', { name: 'Add damage' }).click();
  await editor.getByRole('combobox', { name: 'Damage dice' }).fill('3d6');
  await editor.getByRole('button', { name: 'Save spell' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const doc = vtt.docs('homebrew').find((d) => d.id === 'ember-rain');
        return doc && [doc.area, doc.save, doc.damage];
      }),
    )
    .toEqual([
      { shape: 'sphere', size: 20, width: 5 },
      { ability: 'dex', onSave: 'half', onCast: true },
      [{ dice: '3d6', type: 'force' }],
    ]);
});
