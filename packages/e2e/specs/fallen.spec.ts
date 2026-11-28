// Everyone sees who is down: a dead creature greyed under a red skull, a
// dying character ringed under a red cross, even with its bar hidden.

import { placeToken } from '../support/files.ts';
import { expect, test } from '../support/fixtures.ts';
import { GM, PLAYER_1, atTable } from '../support/table.ts';

test.use({ serverOptions: { prepare: (dir) => placeToken(dir, 'goblin-1', 750, 450) } });

test('every player sees a dead foe and a dying friend, bars or not', async ({ page, seat }) => {
  await atTable(page, GM);
  await page.evaluate(() => {
    vtt.send({ t: 'editToken', token: 'goblin-1', patch: { hp: 0, displayBars: 'never' } });
    vtt.send({ t: 'editToken', token: 'bram', patch: { hp: 0, displayBars: 'never' } });
  });
  const player = await seat(PLAYER_1);
  const fallen = (id: string) => player.evaluate((id) => vtt.token(id)?.fallen, id);
  await expect.poll(() => fallen('goblin-1')).toBe('dead');
  await expect.poll(() => fallen('bram')).toBe('dying');
  expect(await fallen('orrin')).toBeUndefined();
  await player.screenshot({ path: test.info().outputPath('fallen.png') });
});
