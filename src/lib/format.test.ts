import { expect, test } from 'vitest';
import { formatKopecks, plural, typeset } from './format';

const plain = (text: string): string => text.replaceAll(/[\u00A0\u202F]/g, ' ');

test('копейки видны, только когда они есть', () => {
  expect(plain(formatKopecks(13_178_600))).toBe('131 786 ₽');
  expect(plain(formatKopecks(90_550))).toBe('905,50 ₽');
});

test('слово согласуется с числом', () => {
  const shown = [1, 3, 9, 10, 11, 21].map((count) => plain(plural(count, ['позиция', 'позиции', 'позиций'])));
  expect(shown).toEqual(['1 позиция', '3 позиции', '9 позиций', '10 позиций', '11 позиций', '21 позиция']);
});

test('предлоги и числа не отрываются от следующего слова', () => {
  expect(typeset('9 из 10 позиций в вашем проекте')).toBe('9\u00A0из\u00A010\u00A0позиций в\u00A0вашем проекте');
  expect(typeset('Заявка № 853933')).toBe('Заявка №\u00A0853933');
});
