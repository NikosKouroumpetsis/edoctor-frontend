import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { BackofficeMenuRowId } from '$modules/backoffice/lib/menu';

export type BackofficeMenuProps = {
	locale: SupportedLocale;
	/** Each row's page, in the page's language. */
	hrefOf: (row: Exclude<BackofficeMenuRowId, 'sign-out'>) => string;
};
