// The character sheet, laid out like Foundry's: rolling from it, its tabs
// and lists, and the GM's edit mode.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../support/fixtures.ts';
import { screenOf } from '../support/map.ts';
import { GM, PLAYER_2, atTable, chatLog } from '../support/table.ts';

const BRAM: [number, number] = [650, 650];
/** A one-pixel picture to upload. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function openBram(page: Page) {
  const p = await screenOf(page, ...BRAM);
  await page.mouse.click(p.x, p.y);
  await page.keyboard.press('c');
  const sheet = page.getByRole('region', { name: "Bram's character sheet" });
  await expect(sheet).toBeVisible();
  return sheet;
}

test('a player rolls checks, saves and skills from the sheet', async ({ page }) => {
  await atTable(page, PLAYER_2);
  const sheet = await openBram(page);
  await sheet.getByRole('button', { name: 'Strength saving throw' }).click();
  await expect(chatLog(page)).toContainText('STR save');
  await sheet.getByRole('button', { name: 'Dexterity check' }).click();
  await expect(chatLog(page)).toContainText('DEX check');
  await sheet.getByRole('tab', { name: 'Details' }).click();
  await sheet.getByRole('button', { name: /^Athletics/ }).click();
  await expect(chatLog(page)).toContainText('Athletics');
});

test('the inventory lists gear by kind, opens a description in place and filters by name', async ({ page }) => {
  await atTable(page, PLAYER_2);
  const sheet = await openBram(page);
  const armour = sheet.getByRole('region', { name: 'Armour' });
  await expect(armour.getByRole('listitem', { name: 'Chain Mail' })).toBeVisible();
  await expect(armour.getByRole('button', { name: 'Unequip' }).first()).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByRole('button', { name: 'Potion of Healing', exact: true }).click();
  await expect(sheet).toContainText('You regain Hit Points when you drink this potion');
  await sheet.getByRole('searchbox', { name: 'Search' }).fill('cross');
  await expect(sheet.getByRole('listitem', { name: 'Light Crossbow' })).toBeVisible();
  await expect(sheet.getByRole('listitem', { name: 'Chain Mail' })).toHaveCount(0);
});

test('a lit torch shows on the Effects tab with the game time it has left', async ({ page }) => {
  await atTable(page, PLAYER_2);
  await page.evaluate(() => vtt.send({ t: 'useItem', token: 'bram', item: 'torch' }));
  const sheet = await openBram(page);
  await sheet.getByRole('tab', { name: 'Effects' }).click();
  const torch = sheet.getByRole('listitem', { name: 'Torch' });
  await expect(torch).toContainText(/(1 h|59 min) left/);
});

test('the GM makes a skill proficient in edit mode', async ({ page }) => {
  await atTable(page, GM);
  const sheet = await openBram(page);
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  await sheet.getByRole('tab', { name: 'Details' }).click();
  await sheet.getByRole('button', { name: 'Proficient in Athletics' }).click();
  // Strength +3 and proficiency +2.
  await expect(sheet.getByRole('listitem').filter({ hasText: 'Athletics' })).toContainText('+5');
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  await expect(sheet.getByRole('tab', { name: 'Token' })).toHaveCount(0);
  await expect(sheet.getByRole('button', { name: /^Athletics/ })).toContainText('+5');
});

test('the GM steps a saving throw through proficient and expertise in edit mode', async ({ page }) => {
  await atTable(page, GM);
  const sheet = await openBram(page);
  const wisdom = sheet.getByRole('button', { name: 'Wisdom saving throw' });
  // Wisdom 12: +1, a fighter isn't proficient.
  await expect(wisdom).toContainText('+1');
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  const dot = sheet.getByRole('button', { name: 'Proficient in Wisdom saves' });
  await dot.click();
  await expect(wisdom).toContainText('+3');
  await dot.click();
  await expect(wisdom).toContainText('+5');
  await dot.click();
  await expect(wisdom).toContainText('+1');
  // A class save can be taken away too: Strength 16 without proficiency.
  await sheet.getByRole('button', { name: 'Proficient in Strength saves' }).click();
  await sheet.getByRole('button', { name: 'Proficient in Strength saves' }).click();
  await expect(sheet.getByRole('button', { name: 'Strength saving throw' })).toContainText('+3');
});

test('the GM uploads a picture for a token from the Token tab', async ({ page, server }) => {
  await atTable(page, GM);
  const sheet = await openBram(page);
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  await sheet.getByRole('tab', { name: 'Token' }).click();
  await sheet
    .getByLabel('Upload a picture')
    .setInputFiles({ name: 'Bram Face.png', mimeType: 'image/png', buffer: PNG });
  await expect(sheet.getByRole('textbox', { name: 'Picture' })).toHaveValue('/assets/uploads/bram-face.png');
  await expect
    .poll(() => page.evaluate(() => vtt.tokens().find((t) => t.name === 'Bram')?.img))
    .toBe('/assets/uploads/bram-face.png');
  expect(existsSync(join(server.gameDir, 'assets/uploads/bram-face.png'))).toBe(true);
});

test('a player sets their own token’s picture, but not its size', async ({ page, server }) => {
  await atTable(page, PLAYER_2);
  const sheet = await openBram(page);
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  await sheet.getByRole('tab', { name: 'Token' }).click();
  await expect(sheet.getByText('Size', { exact: true })).toHaveCount(0);
  await sheet.getByLabel('Upload a picture').setInputFiles({ name: 'mine.png', mimeType: 'image/png', buffer: PNG });
  await expect(sheet.getByRole('textbox', { name: 'Picture' })).toHaveValue('/assets/uploads/mine.png');
  await expect
    .poll(() => page.evaluate(() => vtt.tokens().find((t) => t.name === 'Bram')?.img))
    .toBe('/assets/uploads/mine.png');
  expect(existsSync(join(server.gameDir, 'assets/uploads/mine.png'))).toBe(true);
});

test('the GM gives heroic inspiration and takes it back', async ({ page }) => {
  await atTable(page, GM);
  const sheet = await openBram(page);
  const inspiration = sheet.getByRole('button', { name: 'Heroic inspiration' });
  await expect(inspiration).toHaveAttribute('aria-pressed', 'false');
  await inspiration.click();
  await expect(inspiration).toHaveAttribute('aria-pressed', 'true');
  await inspiration.click();
  await expect(inspiration).toHaveAttribute('aria-pressed', 'false');
});

test('a player can not give themselves inspiration, and is told why', async ({ page }) => {
  await atTable(page, PLAYER_2);
  const sheet = await openBram(page);
  const inspiration = sheet.getByRole('button', { name: 'Heroic inspiration' });
  await expect(inspiration).toBeDisabled();
  await expect(inspiration.locator('..')).toHaveAttribute('title', 'No heroic inspiration: the GM gives it');
});

test('the GM edits a carried weapon from its attack row, typing the dice on a Ukrainian layout', async ({ page }) => {
  await atTable(page, GM);
  const sheet = await openBram(page);
  const attacks = sheet.getByRole('region', { name: 'Attacks' });
  await attacks.getByRole('button', { name: 'Edit Longsword' }).click();
  const editor = page.getByRole('dialog', { name: /Longsword/ });
  await editor.getByLabel('Damage dice').fill('1в10');
  await editor.getByRole('button', { name: 'Close' }).click();
  // Strength +3 on top of the d10, read the way it rolls.
  await expect(attacks.getByRole('listitem', { name: 'Longsword' })).toContainText('1d10+3');
});

test('the GM gives a weapon a damage formula with two damage types and an attack formula', async ({ page }) => {
  await atTable(page, GM);
  const sheet = await openBram(page);
  const attacks = sheet.getByRole('region', { name: 'Attacks' });
  await attacks.getByRole('button', { name: 'Edit Longsword' }).click();
  const editor = page.getByRole('dialog', { name: /Longsword/ });
  await editor.getByLabel('Damage formula').fill('1d8 slashing + 1d6 fire + str + 1');
  await editor.getByLabel('Attack formula').fill('str + prof + 2');
  await editor.getByRole('button', { name: 'Close' }).click();
  // Strength +3 and 1 on the slashing die, the fire die on its own; +3 + 2 proficiency + 2 to hit.
  const row = attacks.getByRole('listitem', { name: 'Longsword' });
  await expect(row).toContainText('1d8+4 + 1d6');
  await expect(row).toContainText('+7');
});

test('the damage formula offers damage types and names while typing, and fixes a misspelt one', async ({ page }) => {
  await atTable(page, GM);
  const sheet = await openBram(page);
  const attacks = sheet.getByRole('region', { name: 'Attacks' });
  await attacks.getByRole('button', { name: 'Edit Longsword' }).click();
  const editor = page.getByRole('dialog', { name: /Longsword/ });
  const formula = editor.getByRole('combobox', { name: 'Damage formula' });
  await formula.pressSequentially('1d8 + 1d6 fi');
  await expect(page.getByRole('option', { name: /fire/ })).toBeVisible();
  await formula.press('Enter');
  await expect(formula).toHaveValue('1d8 + 1d6 fire');

  await formula.pressSequentially(' + 2*de');
  await expect(page.getByRole('option', { name: /^dex\b/ })).toBeVisible();
  await page.getByRole('option', { name: /^dex\b/ }).click();
  await expect(formula).toHaveValue('1d8 + 1d6 fire + 2*dex');

  await formula.fill('1d8 + 1d6 fier');
  await expect(formula).toHaveAttribute('aria-invalid', 'true');
  await expect(editor).toContainText('Did you mean fire?');
  await editor.getByRole('button', { name: 'Use fire' }).click();
  await expect(formula).toHaveValue('1d8 + 1d6 fire');
  await expect(formula).toHaveAttribute('aria-invalid', 'false');
});

test("the GM adds a campaign skill and it rolls from every sheet's skills", async ({ page }) => {
  await atTable(page, GM);
  await page.getByRole('tab', { name: 'Compendium' }).click();
  await page.getByRole('button', { name: 'Homebrew' }).click();
  await page.getByRole('textbox', { name: 'New skill name' }).fill('Psychic Resistance');
  await page.getByRole('button', { name: 'New skill' }).click();
  await expect(page.getByRole('combobox', { name: 'Ability Psychic Resistance uses' })).toHaveText('Wisdom');

  const sheet = await openBram(page);
  await sheet.getByRole('tab', { name: 'Details' }).click();
  await sheet.getByRole('button', { name: /^Psychic Resistance/ }).click();
  await expect(chatLog(page)).toContainText('Psychic Resistance');

  // This character rolls it with a typed bonus instead of Wisdom.
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  await sheet.getByRole('combobox', { name: 'Ability for Psychic Resistance' }).click();
  await page.getByRole('option', { name: 'Typed bonus' }).click();
  await sheet.getByRole('textbox', { name: 'Psychic Resistance bonus' }).fill('7');
  await sheet.getByRole('textbox', { name: 'Psychic Resistance bonus' }).press('Tab');
  await expect(sheet.getByRole('button', { name: /^Psychic Resistance\s*\+7/ })).toBeVisible();
});

test('a player adds coins and pays a price in silver out of gold, getting change', async ({ page }) => {
  await atTable(page, PLAYER_2);
  const sheet = await openBram(page);
  const purse = sheet.getByRole('region', { name: 'Coins' });
  await purse.getByRole('button', { name: 'Add' }).click();
  await page.getByRole('textbox', { name: 'Gold pieces' }).fill('5');
  await page.getByRole('form', { name: 'Add coins' }).getByRole('button', { name: 'Add' }).click();
  await expect(purse.getByRole('listitem', { name: 'Gold pieces' })).toContainText('5');
  await purse.getByRole('button', { name: 'Pay' }).click();
  await page.getByRole('textbox', { name: 'Silver pieces' }).fill('3');
  await page.getByRole('textbox', { name: 'Copper pieces' }).fill('2');
  await expect(page.getByRole('form', { name: 'Pay coins' })).toContainText('Purse after: 4 gp · 6 sp · 8 cp');
  await page.getByRole('form', { name: 'Pay coins' }).getByRole('button', { name: 'Pay' }).click();
  await expect(purse).toContainText('4.68 gp');
  await expect(purse.getByRole('listitem', { name: 'Copper pieces' })).toContainText('8');
});

test('an ability score takes any number, and typing past it keeps the sheet open', async ({ page }) => {
  await atTable(page, GM);
  const sheet = await openBram(page);
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  const strength = sheet.getByRole('spinbutton').first();
  await strength.click();
  await page.keyboard.press('End');
  await page.keyboard.type('5');
  await expect(sheet).toBeVisible();
  await expect(strength).toHaveValue('165');
  // Saved: out of edit mode the score reads as the server keeps it, with its modifier.
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  await expect(sheet.getByLabel('Score').first()).toHaveText('165');
  await expect(sheet.getByRole('button', { name: /Strength check/ })).toHaveText('+77');
});

test("a player takes back a level from their character's sheet", async ({ page }) => {
  await atTable(page, PLAYER_2);
  const sheet = await openBram(page);
  await expect(sheet).toContainText('Level 3 Fighter');
  const maxHp = () => page.evaluate(() => vtt.token('bram')?.sheet?.maxHp);
  const before = (await maxHp())!;
  await sheet.getByRole('button', { name: 'Level down' }).click();
  const dialog = page.getByRole('dialog', { name: 'Bram: level down' });
  // A level from before levels were recorded: the player says what it gave.
  await expect(dialog).toContainText('before levels were recorded');
  await dialog.getByRole('textbox', { name: 'Hit points it gave' }).fill('4');
  await dialog.getByRole('button', { name: 'Go back to level 2' }).click();
  await expect(sheet).toContainText('Level 2 Fighter');
  await expect.poll(maxHp).toBe(before - 4);
  await expect(chatLog(page)).toContainText('Bram goes back to level 2');
});

test('a number on the sheet can be cleared and typed afresh', async ({ page }) => {
  await atTable(page, GM);
  const sheet = await openBram(page);
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  const speed = sheet.getByRole('spinbutton', { name: 'Speed' });
  await speed.click();
  await speed.press('End');
  await speed.press('Backspace');
  await speed.press('Backspace');
  await expect(speed).toHaveValue('');
  await speed.pressSequentially('25');
  await speed.press('Tab');
  await expect(speed).toHaveValue('25');
  await sheet.getByRole('switch', { name: 'Edit mode (E)' }).click();
  await expect(sheet.getByTitle('Speed')).toHaveText(/25 ft/);
});
