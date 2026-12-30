import { expect, test } from '@playwright/test';

test('с клавиатуры позиции доступны одной остановкой Tab и стрелками', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  const toolbar = page.getByRole('toolbar', { name: 'Перейти к позиции' });
  await page.getByRole('link', { name: /скачать счёт/i }).focus();
  await page.keyboard.press('Tab');
  await expect(toolbar.getByRole('button').first()).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(toolbar.getByRole('button').nth(1)).toBeFocused();
  await expect(page.locator('#item-2')).toHaveAttribute('data-lit', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Подбор, 9 из 10' })).toBeFocused();
});
