import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

/** Без видеокарты страница показывает снимок. Здесь видеокарты нет, поэтому называем рисующий процессор иначе. */
async function openWithScene(page: Page, address: string, size: { width: number; height: number }): Promise<void> {
  await page.addInitScript(() => {
    const UNMASKED_RENDERER_WEBGL = 0x92_46;
    const original = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function getParameter(name: number) {
      return name === UNMASKED_RENDERER_WEBGL ? 'Проверочная видеокарта' : original.call(this, name);
    };
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(size);
  await page.goto(address);
  await expect(page.locator('[data-live="true"]')).toBeVisible({ timeout: 60_000 });
}

const DESKTOP = { width: 1440, height: 900 };

test('курсор на строке подписывает товар в комплекте, клик по товару ведёт к строке', async ({ page }) => {
  await openWithScene(page, './', DESKTOP);
  await page.locator('#item-4').hover();
  await expect(page.getByText('4. Отвод DN110 87°', { exact: true })).toBeVisible();

  const canvas = page.locator('canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Сцены нет на странице');
  await canvas.click({ position: { x: box.width * 0.24, y: box.height * 0.62 } });
  await expect(page.locator('#item-8')).toBeInViewport();
  await expect(page.locator('#item-8')).toBeFocused();
});

for (const state of ['matching', 'offer', 'agreed']) {
  for (const size of [DESKTOP, { width: 390, height: 844 }]) {
    test(`снимок со сценой: ${state}, ${size.width} px`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      await openWithScene(page, `./?state=${state}`, size);
      await page.screenshot({ path: `test-results/scene/${state}-${size.width}.png`, timeout: 60_000 });
      expect(errors).toEqual([]);
    });
  }
}
