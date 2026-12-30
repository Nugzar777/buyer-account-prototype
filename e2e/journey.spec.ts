import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const currentStage = (page: Page) => page.getByRole('list', { name: 'Этапы заявки' }).locator('[aria-current="step"]');

test('по умолчанию: девять из десяти, отвечать не нужно, десятая без цены', async ({ page }) => {
  await page.goto('./');
  await expect(heading(page)).toHaveText(/Подобрали 9\sиз\s10\sпозиций/);
  await expect(page.getByText('Предварительный итог')).toBeVisible();
  const tenth = page.getByRole('row', { name: /Тройник DN160\/110/ });
  await expect(tenth).toContainText('Подбираем товар');
  await expect(tenth).not.toContainText('₽');
});

test('замена принята и согласована: итог вырос, фокус на новом заголовке', async ({ page }) => {
  await page.goto('./?state=offer');
  await page.getByRole('button', { name: 'Принять замену' }).first().click();
  await expect(heading(page)).toHaveText('Предложение готово, проверьте');
  await expect(heading(page)).toBeFocused();
  await expect(page.getByRole('region', { name: 'Итог' })).toContainText(/136\s746\s₽/);
  await page.getByRole('button', { name: 'Согласовать заказ' }).click();
  await expect(heading(page)).toHaveText('Заказ согласован');
  await expect(page).toHaveURL(/state=agreed$/);
});

test('от замены отказались, передумали и отказались снова: заказ на девять, сумма прежняя', async ({ page }) => {
  await page.goto('./?state=offer');
  await page.getByRole('button', { name: 'Продолжить без тройника' }).first().click();
  await page.getByRole('button', { name: 'Изменить ответ по тройнику' }).click();
  await expect(heading(page)).toHaveText(/Нужен ваш ответ/);
  await page.getByRole('button', { name: 'Продолжить без тройника' }).first().click();
  await page.getByRole('button', { name: /Согласовать 9/ }).click();
  await expect(heading(page)).toHaveText('Заказ согласован');
  await expect(page.getByRole('region', { name: 'Итог' })).toContainText(/131\s786\s₽/);
});

test('ответ из строки таблицы оставляет фокус в этой строке', async ({ page }) => {
  await page.goto('./?state=offer');
  await page.locator('#item-10').getByRole('button', { name: 'Принять замену' }).click();
  await expect(page.locator('#item-10 :focus')).toContainText('вы согласились');
});

test('оплата меняет только свой блок, этап остаётся прежним', async ({ page }) => {
  await page.goto('./');
  const before = await currentStage(page).textContent();
  await expect(page.getByRole('region', { name: 'Статус оплаты' })).toContainText('Не оплачен');
  await page.getByRole('checkbox', { name: 'Счёт на 9 оплачен' }).check();
  await expect(page.getByRole('region', { name: 'Статус оплаты' })).toContainText('Оплачен');
  expect(await currentStage(page).textContent()).toBe(before);
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Счёт на 9 оплачен' })).toBeChecked();
});

test('девять оплачены: спрашиваем только про тройник', async ({ page }) => {
  await page.goto('./?state=review-9&paid=1');
  await expect(page.getByRole('button', { name: /Согласовать 9/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Подтвердить без тройника' }).click();
  await expect(page).toHaveURL(/state=agreed-9&paid=1$/);
});

/** Что в карточке счёта: сумма, пометка об оплате и файлы, которые можно скачать. */
const NINE = { sum: /131\s786\s₽/, file: 'DEMO-853933.pdf' };
const TEN = { sum: /136\s746\s₽/, file: 'DEMO-853933-2.pdf' };
const TEE = { sum: /4\s960\s₽/, file: 'DEMO-853933-D.pdf' };
const INVOICES = [
  { state: 'matching', shown: [NINE], paid: false },
  { state: 'matching&paid=1', shown: [NINE], paid: true },
  { state: 'offer', shown: [NINE], paid: false },
  { state: 'offer&paid=1', shown: [NINE], paid: true },
  { state: 'review', shown: [NINE], paid: false },
  { state: 'review&paid=1', shown: [NINE], paid: true },
  { state: 'review-9', shown: [NINE], paid: false },
  { state: 'review-9&paid=1', shown: [NINE], paid: true },
  { state: 'agreed', shown: [TEN], paid: false },
  { state: 'agreed&paid=1', shown: [TEE, NINE], paid: true },
  { state: 'agreed-9', shown: [NINE], paid: false },
  { state: 'agreed-9&paid=1', shown: [NINE], paid: true },
];

for (const { state, shown, paid } of INVOICES) {
  test(`счёт в состоянии ${state}: сумма верная, PDF скачивается`, async ({ page }) => {
    await page.goto(`./?state=${state}`);
    const card = page.getByRole('region', { name: 'Счёт', exact: true });
    await expect(card.getByText('Оплачен', { exact: true })).toHaveCount(paid ? 1 : 0);
    await expect(card.getByText('Оплата означает согласие')).toHaveCount(paid || state === 'agreed' ? 0 : 1);
    const links = card.getByRole('link');
    await expect(links).toHaveCount(shown.length);
    for (const [index, { sum, file }] of shown.entries()) {
      await expect(card.getByText(sum).first()).toBeVisible();
      const [download] = await Promise.all([page.waitForEvent('download'), links.nth(index).click()]);
      expect(download.suggestedFilename()).toBe(file);
      const stream = await download.createReadStream();
      const [first] = await stream.take(1).toArray();
      expect(String(first).slice(0, 5)).toBe('%PDF-');
    }
  });
}

test('срок тройника идёт от его собственного счёта, только если девять уже оплачены', async ({ page }) => {
  const tee = page.getByRole('rowheader', { name: /после оплаты/ }).last();
  for (const state of ['review', 'agreed']) {
    await page.goto(`./?state=${state}`);
    await expect(tee).toHaveText(/^Отгрузим через 5–.7\sрабочих дней после оплаты$/);
    await page.goto(`./?state=${state}&paid=1`);
    await expect(tee).toHaveText(/после оплаты тройника$/);
  }
});

test('без WebGL остаётся снимок комплекта, а подсказки про наведение нет', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('./');
  await expect(page.getByRole('img', { name: /Комплект заявки/ })).toBeVisible();
  await expect(page.getByText('Наведите на строку')).toHaveCount(0);
});
