import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await expect(page.locator('[data-live="true"]')).toBeVisible({ timeout: 30_000 });
});

test('курсор на строке подписывает товар в комплекте, клик по товару ведёт к строке', async ({ page }) => {
  const row = page.locator('#item-4');
  await row.hover();
  await expect(page.locator('[data-live] >> text=4. Отвод DN110 87°')).toBeVisible();

  const canvas = page.locator('canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Сцены нет на странице');
  await canvas.click({ position: { x: box.width * 0.24, y: box.height * 0.62 } });
  await expect(page.locator('#item-8')).toBeInViewport();
  await expect(page.locator('#item-8')).toHaveAttribute('data-lit', 'true');
});

test('с клавиатуры позиции доступны одной остановкой Tab и стрелками', async ({ page }) => {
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
