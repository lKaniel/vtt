// The whole chat is kept: after a reload the log shows the latest messages
// and, scrolled to the top, brings back the older ones.

import { expect, test } from '../support/fixtures.ts';
import { PLAYER_1, atTable, chatLog } from '../support/table.ts';

test('the chat keeps every message and loads older ones on scrolling up', async ({ page }) => {
  await atTable(page, PLAYER_1);
  await page.evaluate(() => {
    for (let i = 0; i < 130; i++) vtt.chat(`line ${i}`);
  });
  await expect(chatLog(page).getByText('line 129', { exact: true })).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => typeof vtt !== 'undefined' && Boolean(vtt.user()));
  const log = chatLog(page);
  await expect(log.getByText('line 129', { exact: true })).toBeVisible();
  await expect(log.getByText('line 0', { exact: true })).toHaveCount(0);
  await expect(async () => {
    await page.locator('.chat-list').evaluate((el) => el.scrollTo({ top: 0 }));
    await expect(log.getByText('line 0', { exact: true })).toBeAttached({ timeout: 500 });
  }).toPass();
});
