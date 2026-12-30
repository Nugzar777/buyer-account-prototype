import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const STATUSES = ['matching', 'offer', 'review', 'review-9', 'agreed', 'agreed-9'];
const STATES = STATUSES.flatMap((status) => [status, `${status}&paid=1`]);
const WIDTHS = [320, 390, 768, 1024, 1440, 1920];

for (const state of STATES) {
  for (const width of WIDTHS) {
    test(`${state}, ${width} px: ничего не вылезает, axe и консоль чистые`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      page.on('pageerror', (error) => errors.push(error.message));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`./?state=${state}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect.soft(sideways, 'страница прокручивается вбок').toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect.soft(violations.map((found) => `${found.id}: ${found.nodes[0]?.target.join(' ') ?? ''}`)).toEqual([]);

      // На длинном снимке закреплённая панель закрыла бы середину страницы.
      await page.locator('aside').evaluateAll((panels) => {
        for (const panel of panels) panel.style.setProperty('position', 'static', 'important');
      });
      await page.screenshot({
        path: `test-results/screens/${state.replace('&paid=1', '-paid')}-${width}.png`,
        fullPage: true,
      });
      expect.soft(errors).toEqual([]);
    });
  }
}
