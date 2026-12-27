import { formatDecimal, formatEuro } from '$shared/lib/format';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** «120 €», «120,50 €»: an amount of the backoffice, cents only when it has them, the same on every page. */
export const staffAmount = (amount: number, locale: SupportedLocale): string =>
	formatEuro(amount, locale);

/** «1.000»: a whole number (units of SMS, how many doctors). */
export const staffCount = (count: number, locale: SupportedLocale): string =>
	formatDecimal(count, locale, 0);
