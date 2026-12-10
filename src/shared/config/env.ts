import { env } from '$env/dynamic/public';

export const appEnvs = ['development', 'test', 'preview', 'production'] as const;
export const appVariants = ['development', 'preview', 'production'] as const;

export type AppEnv = (typeof appEnvs)[number];
export type AppVariant = (typeof appVariants)[number];

const isAppEnv = (value: string | undefined): value is AppEnv =>
	value === 'development' || value === 'test' || value === 'preview' || value === 'production';

const isAppVariant = (value: string | undefined): value is AppVariant =>
	value === 'development' || value === 'preview' || value === 'production';

const mode = import.meta.env.MODE;
const configuredAppEnv = env.PUBLIC_APP_ENV;
const configuredAppVariant = env.PUBLIC_APP_VARIANT;

export const appEnv: AppEnv = isAppEnv(configuredAppEnv)
	? configuredAppEnv
	: isAppEnv(mode)
		? mode
		: 'development';

export const appVariant: AppVariant = isAppVariant(configuredAppVariant)
	? configuredAppVariant
	: appEnv === 'production'
		? 'production'
		: appEnv === 'preview'
			? 'preview'
			: 'development';

export const preferencesStorageKey = `edoctor.${appEnv}.preferences.v1`;
export const consentStorageKey = `edoctor.${appEnv}.consent.v1`;
export const consentRecordedStorageKey = `edoctor.${appEnv}.consent-recorded.v1`;
export const knownAccountStorageKey = `edoctor.${appEnv}.known-account.v1`;
export const authReturnStorageKey = `edoctor.${appEnv}.auth-return.v1`;
export const favoritePendingStorageKey = `edoctor.${appEnv}.favorite-pending.v1`;
export const helpfulStorageKey = `edoctor.${appEnv}.helpful.v1`;
/**
 * 🔴 D-W51-19 (wave 5.1, screen 64): what this device remembers of the account's doctor standing between page loads —
 * only its kind and the mode it opens in, never a fact of the person — so the bar and the home decide before the first
 * paint; a sign-out forgets it.
 */
export const doctorModeStorageKey = `edoctor.${appEnv}.doctor-mode.v1`;
/**
 * 🔴 U-251.3 (3) · D-W61-B5 (wave 6.1, screen 96): the office this device's till opens in — the last one chosen on it, its
 * server id only (never a name, never a fact of the person); a sign-out forgets it.
 */
export const tillOfficeStorageKey = `edoctor.${appEnv}.till-office.v1`;
/**
 * 🔴 D-W62-BB (wave 6.2, screen 112): this browser's station of the till in each office — written with its first payment
 * there, never on opening — by the office's server id and the station's alone (never a name, never a fact of the person);
 * a sign-out forgets it with the office.
 */
export const tillStationStorageKey = `edoctor.${appEnv}.till-station.v1`;
/** 🔴 D-W3-37: the tabs' channel of the session, by its name only (it carries one event, never a fact of the person). */
export const sessionChannelName = `edoctor.${appEnv}.session.v1`;
