const LOCALE = 'ru-RU';
const NBSP = '\u00A0';

/** Деньги хранятся целым числом копеек, как в order.json: суммы не набирают дробный хвост. */
export function formatKopecks(kopecks: number): string {
  const digits = kopecks % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(kopecks / 100);
}

const pluralRules = new Intl.PluralRules(LOCALE);

/** plural(3, ['позиция', 'позиции', 'позиций']) → «3 позиции» с неразрывным пробелом. */
export function plural(count: number, [one, few, many]: readonly [string, string, string]): string {
  const rule = pluralRules.select(count);
  const word = rule === 'one' ? one : rule === 'few' ? few : many;
  return `${count}${NBSP}${word}`;
}

export const positions = (count: number): string => plural(count, ['позиция', 'позиции', 'позиций']);

/** Не отрывает предлоги и числа от следующего слова: «в вашем», «9 из 10 позиций», «3 м». */
export function typeset(text: string): string {
  return text.replaceAll(/(?<=\d) (?=\S)|(?<=(?:^|[\s«(])(?:\p{L}{1,2}|для|без|№)) /giu, NBSP);
}

/** «2-3 рабочих дня» → «2–3 рабочих дня». После тире невидимый знак: строка не рвётся посреди срока. */
export const formatEta = (eta: string): string => eta.replace(/(\d)-(\d)/, '$1–\u2060$2');
