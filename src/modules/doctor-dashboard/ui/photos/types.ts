import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { DoctorPhotoSource } from '$modules/doctor-dashboard/api/images';
import type { DoctorPhotoIssue, DoctorPhotoKind } from '$modules/doctor-dashboard/lib/photos';

/** Every address the photos' page leads to, resolved by the page that holds it in the page's language. */
export type DoctorPhotosLinks = {
	/** «‹» below 950: «Το προφίλ μου», the list (🔴 D-W53-40: an office's photos, the office). */
	profile: string;
	/** «Προσαρμογή» of one photo, a page of its own (U-102). */
	crop: (imageId: string) => string;
	/** 🔴 D-W53-21: «Ρυθμίσεις ιατρείου», the link at the end of the footnote; `null` an office's photos (no footnote). */
	practiceSettings: string | null;
};

/**
 * «Φωτογραφίες» (screen 78): the page's language and its addresses; its facts are the browser's own read. 🔴 D-W53-39
 * (screen 87): the same page for one office's photos — its `source` (the doctor's own when none is given), whose words
 * it says (`kind`), the line over its title (the office's street) and what else a write makes old (`onWrite`).
 */
export type DoctorPhotosProps = {
	locale: SupportedLocale;
	links: DoctorPhotosLinks;
	source?: DoctorPhotoSource;
	kind?: DoctorPhotoKind;
	eyebrow?: string;
	onWrite?: () => void;
};

/** Where the page's read stands: on its way, without an answer, or answered. */
export type DoctorPhotosView = 'loading' | 'failed' | 'ready';

/**
 * One picked file on its way to the server (D-W52-38): waiting for its turn, being sent (how much of it has left), or
 * not sent — with the reason when the file itself was refused (`null`: it may be tried again).
 */
export type DoctorPhotoUpload = {
	id: number;
	/** The picked file itself, shown in its tile while it travels (an address of this tab only). */
	preview: string;
	status: 'waiting' | 'sending' | 'failed';
	progress: number;
	issue: DoctorPhotoIssue | null;
};

/** A picked file the device's own check refused: its name and the page's words for the reason. */
export type DoctorPhotoRejection = { id: number; name: string; text: string };
