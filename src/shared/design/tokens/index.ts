import {
	containers,
	controls,
	elevation,
	leading,
	media,
	radius,
	sheet,
	spacing,
	steps,
	typography
} from './tokens';

export {
	breakpoints,
	containers,
	controls,
	elevation,
	field,
	icon,
	leading,
	media,
	radius,
	sheet,
	spacing,
	steps,
	switchGeometry,
	textScale,
	tracking,
	typography
} from './tokens';
export type { FieldBox, SwitchBox, TypographyToken } from './tokens';

export type TypographyRole = keyof typeof typography;

/** The product's name as the UI writes it (the application's token, U-03.7); no component spells it out. */
export const brandName = 'edoctor';

// Web-only sizes with no counterpart in the shared scale; they reach the theme next to the shared names.
export const platform = {
	spacing: {
		'bar-top': 64,
		// The top bar's «e+» square (U-16.8): the prototype's 26 is off the 4px grid every name keeps, so 24.
		'brand-mark': 24,
		'icon-tile': 48,
		'dial-code-w': 56,
		'menu-max-h': 288,
		'menu-min-w': 160,
		'popover-sm': 224,
		'popover-md': 288,
		'popover-lg': 320,
		// The application's hover card width (its platform name, same value): `HoverCard` `md`, the default (R7-2).
		'hover-card-w': 256,
		'textarea-md': 64,
		'textarea-lg': 80,
		'textarea-xl': 96,
		'histogram-sm': 80,
		'histogram-md': 112,
		'histogram-lg': 128,
		// The application's platform names for the price filter's min / max columns (`RangeHistogram`), same values.
		'range-field-sm': 112,
		'range-field-md': 144,
		'range-field-lg': 160,
		'dropzone-min-h': 288,
		'drawer-handle': 48,
		'drawer-inset': 96,
		// The application's platform name for the pill CTA's inline padding (`StickyActionBar`), same name, same value.
		'cta-inline': 32,
		// Wave 1.0 frame (U-16 ⇒ U-19, the approved prototype): apple.com's top bar box (980 + 22 a side), the glass
		// tab capsule below 744 (U-134.6, D-W4-53: five tabs, the prototype's `.a-tabs.web` 384), the account menu and
		// the floating consent card from 744.
		'bar-content': 1024,
		'tab-capsule-w': 384,
		'account-menu-w': 260,
		'consent-card-w': 720,
		// Wave 1.0 search (U-23.2): Airbnb's panel under the bar from 744, 425 wide — 424 on the 4px grid.
		'search-panel-w': 424,
		// The top bar's small search pill (U-16.7): each of its three parts at most 224 before «…» (NIT-7 of U-29: its
		// own name, the value it had as `popover-sm`).
		'compact-search-part': 224,
		// Wave 1.0 results (U-24.4, §7.1–7.2 of the wave record, the prototype's numbers): the price pin's 28, the pin
		// card's 128 photo, the pin card over the phone's sheet (184) and over the 744 map switch (96), the phone
		// sheet's top strip when only «Βρέθηκαν N» shows (168), the phone list's end clearing the capsule (150 ⇒ 152)
		// and the results grid's row gap (Airbnb's 28 × 24, §7.4).
		'pill-inset': 44,
		'results-row-gap': 28,
		'map-pin': 28,
		'map-card-media': 128,
		'map-card-over-sheet': 184,
		'map-card-over-switch': 96,
		'map-sheet-peek': 168,
		'results-list-end': 152,
		// The 744 map switch's distance from the bottom edge (NIT-7 of U-29, U-32.3: its own name, the value it had as
		// `control-xs`).
		'map-switch-bottom': 32,
		// Wave 1.5 · screen 5, the profile (U-41.1, the prototype `?ph=a`, the application's names): the `MediaGallery`'s
		// square from 744 held between 260 and 360 (`w-gallery-fluid`: the prototype's `clamp(260px, 26vw, 360px)`) and
		// its 56 thumbnails; the profile's sides from 744 and 1128 (Airbnb's 40 / 80); the section bar (fixed 80); the
		// sticky card's top (the section bar 80 + 24); the wide window of the reviews and the location (1032).
		'gallery-main': 260,
		'gallery-main-lg': 360,
		'gallery-thumb': 56,
		'profile-gutter': 40,
		'profile-gutter-lg': 80,
		'section-bar': 80,
		'card-sticky-top': 104,
		'window-wide': 1032,
		// The profile's office map (the prototype's `.p-map`): 300 on the phone, 400 from 744, 480 from 1128.
		'office-map': 300,
		'office-map-md': 400,
		'office-map-lg': 480,
		// The profile's two columns of a section from 744 (Airbnb's 64 between them) and its reviews' rows (40).
		'profile-columns': 64,
		'review-rows': 40,
		// Wave 1.5 · screens 6–10 (U-57.4, U-59.1, U-62.1, the approved prototypes 06/07/10): the `DocumentPage`'s text
		// column from 1128 (600; 568 = `container-dialog` at 744–1127), its sticky aside (320) and the FAQ's wider
		// column (U-60.1, 720: the top of the text pages' 600–720).
		'document-column': 600,
		'document-aside': 320,
		'document-wide': 720,
		// Their rhythm, off the 4 grid's first six steps: a heading's room above (40 · 36 in a legal text), the
		// breadcrumbs' top (28), the sticky «Σε αυτό το …» row below 744 (52) and the gap before «Περισσότερα άρθρα»
		// and between the FAQ's topics (56).
		'reading-gap': 40,
		'reading-gap-sm': 36,
		'reading-crumbs': 28,
		'reading-row': 52,
		'reading-more': 56,
		// The status page's picture from 1128 (U-61.1, the prototype 09: 440 beside the words; 320 below 1128).
		'status-art': 440,
		// Wave 2 · screen 11 (U-66.2 Ε1): the reviews' window of one column, 664 at 744–1127 (720 = `document-wide` from
		// 1128) and 800 high at most. Screen 13 (U-68.1 Ε1): the office's text column from 1128 (320 = `document-aside`).
		'window-reviews-sm': 664,
		'window-h': 800,
		'office-aside': 400,
		// Screens 14, 15 (U-70, U-72): the window of the services and the fields of expertise, Airbnb's 780.
		'window-md': 780,
		// U-70 Π5 / U-73 Π3: the widths of the box at which a row keeps its fee beside it and a card its numbers.
		'row-wide': 520,
		'card-wide': 340,
		// Screens 18 + 21 (U-84): the inbox's list from 950 and from 1128; a bubble's most from 744 and the avatar beside
		// it, the composer's pill and its «↑», all from 744 (below it the application's, U-81.2); its six lines, which are
		// also where the #18's field starts, and that field's
		// most; «Επικοινωνήστε με τον γιατρό» from 744; the pill «Προφίλ» of a conversation's bar.
		'inbox-list-w': 380,
		'inbox-list-w-lg': 400,
		'inbox-art-w': 168,
		'bubble-max-w': 560,
		'bubble-avatar': 28,
		'composer-min-h': 44,
		'composer-send': 36,
		'composer-field': 156,
		'compose-field-max': 320,
		'contact-w': 288,
		'thread-pill-h': 36,
		// The message in quote of a report: past it, it scrolls.
		'quote-max-h': 140,
		// Wave 3 · screens 33–42 (record §6.3, the approved prototype's `doctor.css`): the steps' column (Airbnb's 630, 628
		// on the 4 grid), the steps' own top bar from 744 (80) and the pills on it (36 below 744; 40 = `control-sm` from it).
		'wizard-column': 628,
		'wizard-top': 80,
		'wizard-pill': 36,
		// Wave 3 · screen 30 (record §3.4, Airbnb's checkout measured 05/11): the one column from 744 (440); from 950 the
		// two (`grid-checkout`): the panel 386 ⇒ 384 on the 4 grid, 440 from 1128, 524 from 1440, beside the card 332,
		// 368, 372, 64 apart (80 from 1128); the card's photo (80 below 744, `avatar-2xl` 96 from it) and the note's 104.
		'checkout-main': 384,
		'checkout-main-lg': 440,
		'checkout-main-xl': 524,
		'checkout-aside': 332,
		'checkout-aside-lg': 368,
		'checkout-aside-xl': 372,
		'checkout-gap': 64,
		'checkout-gap-lg': 80,
		'checkout-photo': 80,
		'checkout-note': 104,
		// Wave 4 · screens 50–55 (record §6.1, §11.2, the approved prototype's `appt.css:227-333`, `55-relatives/appt.css:456-463`):
		// the `SplitView`'s list from 950 (420, 460 from 1128) and its one centred column when nothing goes on the right
		// (640, U-139.1); a change screen's column 744–949 (640) and in the right column from 950 (656, 688 from 1128,
		// 704 from 1440).
		'split-list-w': 420,
		'split-list-w-lg': 460,
		// Wave 4.5 · screen 57 (U-167, D-W45-08, the approved prototype's `57-settings/set.css` `.s-split`): the `SplitView`'s
		// menu column from 950 (340, 420 from 1128) — what it opens is centred in what is left, at most `split-solo` wide.
		'split-menu-w': 340,
		'split-menu-w-lg': 420,
		// Wave 5.2 · step 0 (U-215.3, D-W52-13 / 14; `57-settings/set.css:35-38`, `64-switch/sw.css:431-449`): the menu
		// itself, 324 in the middle of its column from 1128 (the column `max(420, 30%)`, `grid-menu`), and the rail the
		// menu folds to — the frame's inset on each side of the bar's mark, so its icons stand under it: 24 + 24 + 24,
		// and 48 + 24 + 48 from 1128 (the prototype's 74 / 122 carry its 26 mark, off the grid as `brand-mark` says).
		'split-menu': 324,
		'split-rail': 72,
		'split-rail-lg': 120,
		'split-solo': 640,
		'pane-column': 640,
		'split-sub': 656,
		'split-sub-lg': 688,
		'split-sub-xl': 704,
		// … and the right column's inset from 950 (`appt.css:232`, `:242`: 48 a side, 64 from 1128), the 51's and its change
		// screens' (`:323`, `:329`). 🔴 U-167 (D-W45-56): both sides the same from 1440 too — the 80 on the left alone
		// (`pane-inset-xl`, `appt.css:245`, `:332`) has no reader since the column sits in the middle of the right side.
		'pane-inset': 48,
		'pane-inset-lg': 64,
		'pane-inset-xl': 80,
		// … and the 51's wait in it: the card's box (`appt.css:205-206`, `.a-dsk .box` 320; review w4-w4 R1 NIT-2), the
		// short one below it `placeholder-lg` 96 (`.box.s`).
		'pane-skeleton': 320,
		// Screen 54's words of the review, at least 136 high (`54-rating/appt.css:303` `.a-area`; card w4-w7), and screen
		// 55's row of a relative: the initial in its 44 circle (`55-relatives/appt.css:424` `.r-av`).
		'review-comment': 136,
		'relative-initial': 44,
		// Wave 4.5 · screen 56 (record §5.1, `56-profile/prof.css:16` `.p-card .av`): the initial's circle of the name card.
		'profile-initial': 88,
		// Wave 4.5 · screen 63 (record §5.1, §5.8; `63-inbox/list.css:5, :9` `.i-gear`, `.i-row .ic`): the 44 circle of a
		// notification's glyph, of the list's gear and of the «Προφίλ»'s bell (inside its 48 target where it is pressed).
		'inbox-glyph': 44,
		// Screen 50's capsules «Επερχόμενα / Ιστορικό» (`54-rating/appt.css:73` `.a-chip`, D-W4-66): the `Chip`'s `tab` pill.
		'chip-tab': 36,
		// 🔴 D-W4-65: the screen from which the capsule is its whole 384 (`tab-capsule-w` + 8 a side) — as at 402, where five
		// tabs fit as equal shares at 12; narrower, the capsule shrinks with the screen and packs them (`capsule-narrow`).
		'tab-capsule-fit': 400,
		// Wave 5.2 · screen 85 (`64-switch/sw.css:653` `.w-aredit`): the article editor's writing area, at least 300 high.
		'article-editor': 300,
		// … and its pictures (`sw.css:635`, `:668` `.w-arcover`, `.w-arpic`): a cover at most 260 high, a picture of a
		// text at most 320, and the 40 glyph of a picture that is not there (`sw.js:681` `sv(AR_PIC, 40, 1.4)`).
		'cover-max': 260,
		'figure-max': 320,
		'figure-glyph': 40,
		// Wave 5.3 · screen 90 «Ημερολόγιο» (U-236.1, D-W53-81; `64-switch/sw.css:809-899` `.w-cl*`): the page from 950
		// (1280, the month beside its day), the day's column beside the month (360) and where it holds while the month
		// scrolls (the bar 64 + 24); a month's cell (112 from 950, 52 below) and its day's mark from 950 (28); the
		// grid's hours down the side (52) and an hour's height in the week (52) and in the day (84).
		'calendar-page': 1280,
		'calendar-side': 360,
		'calendar-side-top': 88,
		'calendar-cell': 112,
		'calendar-cell-sm': 52,
		'calendar-mark': 28,
		'calendar-rail': 52,
		'calendar-hour': 52,
		'calendar-hour-lg': 84,
		// Wave 5.3 · screen 92 «Σύνδεση ημερολογίου» (U-238.1, D-W53-100.4; `64-switch/sw.css:923` `.w-ckic`): the 44 tile of a
		// provider's mark on its card.
		'provider-tile': 44,
		// Wave 6.2 · screen 115 «Εκδόθηκε» (D-W62-E6; `sale.css:279-280` `.q-dqr`, `.q-qr`): the receipt's QR, 112 square.
		'qr-code': 112,
		// Wave 6.3 · screen 127 «Εμφάνιση απόδειξης» (D-W63-41; `review/wave6/print.css:46-68` `.y-lkcols`, `.y-rc`, `.y-rc80`,
		// `.y-ap`): the preview's column beside the settings (340, 40 from them), held under the bar while they scroll (the
		// bar 64 + 24);
		// the roll as the page draws it, 57 mm 220 and 80 mm 300; the A4 page's miniature (the prototype's 290 on the 4 grid,
		// 288) — the A4 receipt as it prints (210 mm, 794 at 96 an inch: 792 on the grid) drawn at that width.
		'receipt-preview': 340,
		'receipt-preview-gap': 40,
		'receipt-preview-top': 88,
		'receipt-roll': 220,
		'receipt-roll-lg': 300,
		'receipt-a4-preview': 288,
		'receipt-a4': 792,
		// … the A4 paper's edge to its words on the screen: the print sheet's 48 (`section-lg`, `layout.css`
		// `[data-print-sheet]`, D-W63-6A) and the paper's own 24 — the room «Μοντέρνα»'s band runs over to the edge (D-W63-4D) …
		'receipt-a4-edge': 72,
		// … and the logo on the A4 paper, at the top on the right (D-W63-40), at most 80 high.
		'receipt-logo': 80,
		// Wave 6.3 · screen 128 «Τι παίρνει ο ασθενής» (D-W63-56; `review/wave6/print.css:93-111` `.y-mail`, `.y-phone`): the
		// receipt's email drawn at a mail's width (384, its words on the shared scale) and shown in the preview at the
		// prototype's 300; the phone the SMS lands on, 260.
		'receipt-mail': 384,
		'receipt-mail-preview': 300,
		'receipt-sms': 260
	},
	// 🔴 D-W4-65 (the approved prototype's `.a-tabs.web button`, `54-rating/appt.css:66`): the ONE text role the web has
	// outside the shared scale — the capsule's words when FIVE tabs share a capsule narrower than its 384, 11/600. The shared
	// scale keeps its floor of 12 (`tokens.test.ts`); nothing else may wear this role.
	typography: {
		'tab-label': { size: 11, weight: 600, lineHeight: 1.4 }
	},
	// The sixth corner (U-25.4): 32, ONLY for the web's panels and windows from 744 (`rounded-panel`: the search
	// panel 425, the filters window 568). The shared five (`radius`) stay the application's.
	radius: {
		panel: 32,
		// Screen 21 (U-84.1, the approved prototype): a message's corner and the one that joins it to the next of its group.
		bubble: 20,
		'bubble-tail': 6
	},
	// The frosted surfaces of the frame (U-16.8, U-16.10): `backdrop-blur-bar` (apple.com's 20) and
	// `backdrop-blur-glass` (the capsule's 7), emitted as the theme's `--blur-*`; `backdrop-blur-search` the
	// phone's search window over the page (U-23.2, 18).
	blur: {
		bar: 20,
		glass: 7,
		search: 18
	},
	// The drag distance that closes a drawer whose size cannot be measured; the panels travel their own size (U-09.8).
	motion: {
		dismiss: 80
	}
} as const;

/**
 * The kit's motion, web-only names in ONE place (U-09.8): durations in ms and curves as CSS cubic-béziers. The
 * theme makes them `duration-<name>` / `ease-<name>` classes; every motion of the web is CSS on them (U-12.2).
 * Where the application animates the same unit, its numbers: `sheet` gorhom's (5.2.14 `ANIMATION_CONFIGS`): 250 ms
 * `Easing.out(Easing.exp)` on Android, a spring on iOS (damping 500, stiffness 1000, mass 3, `overshootClamping`;
 * ~95 % at 0.26 s) — the web keeps 250 ms `expoOut` as the one curve near both; `accordion` its `accordionAnimationDuration` + Reanimated's `withTiming` default
 * `Easing.inOut(Easing.quad)`, `zoom` its `MODAL_ANIMATION_DURATION` (open `out(cubic)`, close `in(cubic)`),
 * `label` the `FloatingLabel`'s `labelAnimationDuration` + the same `withTiming` default, `segment` the
 * `SegmentedControl`'s `THUMB_SLIDE_DURATION_MS` + `out(cubic)`. Every other motion is Airbnb's
 * 0.25 s `cubic-bezier(0.2, 0, 0, 1)` (`standard`); `reveal` is Airbnb's fade of what arrives (0.8 s on that same
 * curve, measured, U-14.1): a photo that loads goes 0 ⇒ 1 on `duration-reveal ease-standard`; `consent` is Airbnb's
 * consent card rising in and out (0.4 s on that curve, the wave record §4.5). `fold` is the `SplitView`'s menu
 * column gliding to its rail and back (U-216.2, D-W52-14, `64-switch/sw.css:431-441`: 0.32 s on `standard`), `fold-out`
 * what leaves it (0.12 s) and `fold-in` what arrives (0.2 s), after `delay`'s wait: the rail 0.14 s, the menu 0.12 s
 * (`delay-<name>` classes). They play whatever the device's motion setting (U-12.1).
 */
export const motion = {
	duration: {
		standard: 250,
		sheet: 250,
		accordion: 220,
		zoom: 220,
		label: 200,
		segment: 180,
		reveal: 800,
		consent: 400,
		fold: 320,
		'fold-out': 120,
		'fold-in': 200
	},
	delay: {
		'fold-rail': 140,
		'fold-menu': 120
	},
	easing: {
		standard: [0.2, 0, 0, 1],
		sheet: [0.16, 1, 0.3, 1],
		accordion: [0.45, 0, 0.55, 1],
		'zoom-in': [0.33, 1, 0.68, 1],
		'zoom-out': [0.32, 0, 0.67, 0],
		label: [0.45, 0, 0.55, 1],
		segment: [0.33, 1, 0.68, 1]
	}
} as const;

export type MotionDuration = keyof typeof motion.duration;
export type MotionEasing = keyof typeof motion.easing;

/** A curve of `motion.easing` as CSS. */
export function cubicBezierCss(name: MotionEasing): string {
	return `cubic-bezier(${motion.easing[name].join(', ')})`;
}

/**
 * The modal panel's fade (the application's `panelStyle`, U-12.2): none while the zoom's progress is under
 * `hiddenUntil`, then linear in it. The theme draws it as `ease-modal-panel-in | out`, two curves for
 * `transition-[translate,opacity]`: the rise on the zoom's own curve, the fade on `linear()` points of it.
 */
export const panelFade = { hiddenUntil: 0.35, points: 24 } as const;

/**
 * A CSS `cubic-bezier(x1, y1, x2, y2)` as a function of time: x(s) is solved for s by Newton's method, with a
 * bisection when the slope is flat, then y(s) is the eased progress (the browser's own algorithm).
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
	const ax = 3 * x1 - 3 * x2 + 1;
	const bx = 3 * x2 - 6 * x1;
	const cx = 3 * x1;
	const ay = 3 * y1 - 3 * y2 + 1;
	const by = 3 * y2 - 6 * y1;
	const cy = 3 * y1;
	const xAt = (s: number) => ((ax * s + bx) * s + cx) * s;
	const yAt = (s: number) => ((ay * s + by) * s + cy) * s;
	const slopeAt = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
	return (t: number) => {
		if (t <= 0) return 0;
		if (t >= 1) return 1;
		let s = t;
		for (let index = 0; index < 8; index += 1) {
			const error = xAt(s) - t;
			const slope = slopeAt(s);
			if (Math.abs(error) < 1e-7) return yAt(s);
			if (Math.abs(slope) < 1e-6) break;
			s -= error / slope;
		}
		let low = 0;
		let high = 1;
		s = t;
		while (high - low > 1e-7) {
			if (xAt(s) < t) low = s;
			else high = s;
			s = (low + high) / 2;
		}
		return yAt(s);
	};
}

/**
 * A length on the shared step scale: `step(3)` is what the class `p-3` renders. Runtime code (a menu's
 * `sideOffset`, a viewport padding, a minimum thumb) reads small lengths through this, never as a number.
 */
export function step(count: number): number {
	return count * steps.base;
}

/**
 * Every `--spacing-<name>` the theme defines, name ⇒ CSS value: the shared spacing, control and media
 * names, the web-only names and the sheet heights (in `dvh`). The theme generator and the class merger
 * both read this one list, so a class the merger knows is always a class the theme emits.
 */
export const spacingScale: Readonly<Record<string, string>> = Object.fromEntries([
	...[spacing, controls, media, platform.spacing].flatMap((family) =>
		Object.entries(family).map(([name, value]): [string, string] => [name, `${value}px`])
	),
	...Object.entries(sheet).map(([name, value]): [string, string] => [
		`sheet-${name}`,
		`${value}dvh`
	])
]);

/** Every `--radius-<name>` the theme defines: the shared five, then the web's panel corner (U-25.4). */
export const radiusScale: Readonly<Record<string, number>> = { ...radius, ...platform.radius };

/** The theme keys `tailwind-merge` needs to tell our named sizes apart from colors and each other. */
export const mergeTheme = {
	text: [...Object.keys(typography), ...Object.keys(platform.typography)],
	spacing: Object.keys(spacingScale),
	radius: Object.keys(radiusScale),
	container: Object.keys(containers),
	leading: Object.keys(leading),
	shadow: Object.keys(elevation)
};
