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

test('переключение состояний с клавиатуры не прокручивает страницу', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 813 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Подбор, 9 из 10' }).evaluate((button) => button.focus({ preventScroll: true }));
  for (const title of [/Нужен ваш ответ/, /Предложение готово/]) {
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
  }
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('панель проверяющего не закрывает кнопку в таблице, на которую пришёл фокус', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 813 });
  await page.goto('./?state=offer');
  await page.getByRole('toolbar', { name: 'Перейти к позиции' }).getByRole('button').first().focus();
  await page.keyboard.press('Tab');
  const accept = page.locator('#item-10').getByRole('button', { name: 'Принять замену' });
  await expect(accept).toBeFocused();
  const panel = page.getByRole('complementary', { name: 'Панель проверяющего' });
  const panelTop = await panel.evaluate((element) => element.getBoundingClientRect().top);
  await expect.poll(() => accept.evaluate((element) => element.getBoundingClientRect().bottom)).toBeLessThanOrEqual(panelTop);
});

test('панель проверяющего на ноутбуке стоит в один ряд, обе согласованные версии на ней есть', async ({ page }) => {
  // 1440 точек минус обычная полоса прокрутки: в проверках её нет.
  await page.setViewportSize({ width: 1425, height: 900 });
  await page.goto('./');
  const panel = page.getByRole('complementary', { name: 'Панель проверяющего' });
  expect(await panel.evaluate((element) => element.clientHeight)).toBeLessThan(64);
  await page.getByRole('button', { name: 'Согласовано, 9' }).click();
  await expect(page).toHaveURL(/state=agreed-9$/);
  await page.getByRole('button', { name: 'Согласовано, 10' }).click();
  await expect(page).toHaveURL(/state=agreed$/);
});
