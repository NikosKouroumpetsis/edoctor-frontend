import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { parseIdentifier } from '$modules/auth/lib/identifier';
import { readStaffDoctorsSearch, splitStaffDoctorsSearch } from '$modules/backoffice/lib/doctors';
import type { StaffDoctorPartLinks } from '$modules/backoffice/lib/licenses';
import {
	backofficePaths,
	doctorLicenseChangePath,
	doctorPath,
	doctorsSearch,
	newDoctorPath,
	newLicenseSearch,
	type BackofficeDoctorsAddress,
	type BackofficeDoctorsList
} from '$modules/backoffice/lib/paths';
import type { BackofficeDoctorLinks } from '$modules/backoffice/ui/doctor';
import type { BackofficeDoctorsLinks } from '$modules/backoffice/ui/doctors';
import type { NewDoctorLinks } from '$modules/backoffice/ui/new-doctor';
import { doctorProfilePath } from '$modules/doctor/lib/detail';
import type { BackofficeDoctorsScreenData } from '../types';

/** One address' search after another's: `?for=` of a new licence, then the list's `?view=&q=`. */
const joinSearch = (first: string, second: string) =>
	first && second ? `${first}&${second.slice(1)}` : first || second;

/** An email or a mobile as the sign-in reads it, in the server's form; `null` for words that are neither. */
function readIdentifier(typed: string): string | null {
	const identifier = parseIdentifier(typed);
	if (!identifier) return null;
	return 'email' in identifier ? identifier.email : identifier.mobilePhone;
}

/** The path and the search of what the address names, without the list's own. */
function pathOf(address: BackofficeDoctorsAddress): { path: string; search: string } {
	switch (address.view) {
		case 'list':
			return { path: backofficePaths.doctors, search: '' };
		case 'new-doctor':
			return { path: newDoctorPath, search: '' };
		case 'doctor':
			return { path: doctorPath(address.doctorId), search: '' };
		case 'licenses':
			return { path: doctorPath(address.doctorId, 'licenses'), search: '' };
		case 'new-license':
			return {
				path: doctorPath(address.doctorId, 'licenses/new'),
				search: address.target ? newLicenseSearch(address.target, address.cover) : ''
			};
		case 'change-license':
			return { path: doctorLicenseChangePath(address.doctorId, address.licenseId), search: '' };
		case 'sms':
			return { path: doctorPath(address.doctorId, 'sms'), search: '' };
		case 'new-sms':
			return { path: doctorPath(address.doctorId, 'sms/new'), search: '' };
	}
}

/**
 * Wave 7.2 · screens 145 to 149 (`/backoffice/doctors/**`): the page the route names, its language, and every address it
 * leads to — in the page's language and resolved here (a module knows no route), each with what is chosen and searched in
 * the list, so «back» and a reload find it as it was. 🔴 A search that is no name (a mobile, a tax number, an email) is in
 * none of them: it is read from the page's state, and an address that came with one is cleaned at once.
 */
export function useBackofficeDoctorsScreen(data: () => BackofficeDoctorsScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	// The search that is in no address. An entry that says nothing of it (the licences, a card opened below 950) leaves the
	// list beside it as it was; the bare list, from the bar, starts without one.
	let carried = '';
	const hidden = $derived.by(() => {
		const { view } = data().address;
		const told = readStaffDoctorsSearch(page.state);
		if (told !== null) carried = told;
		else if (view === 'list') carried = '';
		return carried;
	});
	const address = $derived.by((): BackofficeDoctorsAddress => {
		const named = data().address;
		return hidden ? { ...named, list: { ...named.list, q: hidden } } : named;
	});
	const withList = (path: string, list: BackofficeDoctorsList, search = '') => {
		const q = splitStaffDoctorsSearch(list.q).address;
		return `${href(path)}${joinSearch(search, doctorsSearch({ ...list, q }))}`;
	};
	const listLinks = $derived<BackofficeDoctorsLinks>({
		at: (doctorId, list) => withList(doctorPath(doctorId), list),
		here: (list) => {
			const { path, search } = pathOf(address);
			return withList(path, list, search);
		},
		newDoctor: (list) => withList(newDoctorPath, list)
	});
	const cleaned = $derived.by(() => {
		const { list } = data().address;
		const { address: named, state } = splitStaffDoctorsSearch(list.q);
		return named === list.q ? null : { href: listLinks.here(list), state };
	});
	const doctorLinks = $derived<BackofficeDoctorLinks>({
		back: withList(backofficePaths.doctors, address.list),
		publicProfile: (slug) => href(doctorProfilePath(slug)),
		registration: 'doctorId' in address ? href(doctorPath(address.doctorId, 'registration')) : '',
		setup: 'doctorId' in address ? href(doctorPath(address.doctorId, 'setup')) : ''
	});
	const newDoctorLinks = $derived<NewDoctorLinks>({
		list: withList(backofficePaths.doctors, address.list),
		doctor: (doctorId) => withList(doctorPath(doctorId), address.list),
		registration: (doctorId) => href(doctorPath(doctorId, 'registration'))
	});
	const partLinks = $derived.by((): StaffDoctorPartLinks | null => {
		if (!('doctorId' in address)) return null;
		const { doctorId, list } = address;
		return {
			doctor: withList(doctorPath(doctorId), list),
			licenses: withList(doctorPath(doctorId, 'licenses'), list),
			newLicense: (preset, cover) =>
				withList(
					doctorPath(doctorId, 'licenses/new'),
					list,
					preset ? newLicenseSearch(preset, cover) : ''
				),
			changeLicense: (licenseId) => withList(doctorLicenseChangePath(doctorId, licenseId), list),
			packages: withList(doctorPath(doctorId, 'sms'), list),
			newPackage: withList(doctorPath(doctorId, 'sms/new'), list)
		};
	});

	return {
		get locale() {
			return locale;
		},
		get address() {
			return address;
		},
		/**
		 * The same page without the search its address came with (typed by hand, kept from before), and the state that keeps
		 * the words; `null` for an address that says no more than it may.
		 */
		get cleaned() {
			return cleaned;
		},
		/** The list's own addresses (screen 145). */
		get listLinks() {
			return listLinks;
		},
		/** The card's own addresses (screen 146). */
		get doctorLinks() {
			return doctorLinks;
		},
		/** Where «Νέα εγγραφή γιατρού» leads (screen 150), and the sign-in's own reading of what is typed there. */
		get newDoctorLinks() {
			return newDoctorLinks;
		},
		readIdentifier,
		/** Where the licences and the SMS of the open doctor lead (screens 147, 148); `null` with none open. */
		get partLinks() {
			return partLinks;
		}
	};
}
