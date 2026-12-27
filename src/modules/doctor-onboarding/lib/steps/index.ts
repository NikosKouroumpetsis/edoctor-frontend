import type {
	DoctorOnboardingProgress,
	DoctorOnboardingSection
} from '$modules/doctor-onboarding/api/progress';

/** The sign-up's steps in the prototype's order (`doctor.js` STEPS, the application's `DOCTOR_ONBOARDING_STEPS`). */
export const DOCTOR_ONBOARDING_STEPS = [
	'overview',
	'stage-1',
	'basic',
	'email',
	'email-code',
	'specialty',
	'stage-2',
	'location',
	'address-confirm',
	'pin',
	'office',
	'amenities',
	'payments',
	'price',
	'calendar',
	'stage-3',
	'terms',
	'access',
	'done'
] as const;

export type DoctorOnboardingStep = (typeof DOCTOR_ONBOARDING_STEPS)[number];

/**
 * Who walks the steps: the doctor; the doctor of a sign-up filled in already but for the doctor's own part (`ready`); or
 * (wave 7.2, screen 150) the eDoctor team for the doctor.
 */
export type DoctorOnboardingWalk = 'own' | 'ready' | 'on-behalf';

/**
 * Wave 7.2 · screen 150 (`api-contract.md` §Η.3): the team walks the same steps but the email's code, which reaches the doctor
 * alone, and ends on «Ασφάλιση και όροι», where the sign-up leaves for the doctor's own acceptance. That doctor ends there
 * too: what to turn on is answered, so «Πρόσβαση» is no step of a `ready` one.
 */
const WALKS: Record<DoctorOnboardingWalk, readonly DoctorOnboardingStep[]> = {
	own: DOCTOR_ONBOARDING_STEPS,
	ready: DOCTOR_ONBOARDING_STEPS.filter((step) => step !== 'access'),
	'on-behalf': [
		...DOCTOR_ONBOARDING_STEPS.filter(
			(step) => !['email-code', 'terms', 'access', 'done'].includes(step)
		),
		'access',
		'terms',
		'done'
	]
};

/** Whether the walk has a page: the team has none for the email's code. */
export function isDoctorOnboardingWalked(
	screen: DoctorOnboardingScreen,
	walk: DoctorOnboardingWalk
): boolean {
	return WALKS[walk].includes(doctorOnboardingStepOf(screen));
}

/** U-102: the screens a step opens and that return to it (`SUB` of the prototype): no step, no bar, no progress. */
export const DOCTOR_ONBOARDING_SUB_SCREENS = {
	'specialty-list': 'specialty',
	'address-search': 'location'
} as const satisfies Record<string, DoctorOnboardingStep>;

export type DoctorOnboardingSubScreen = keyof typeof DOCTOR_ONBOARDING_SUB_SCREENS;

/** Every page of the sign-up: a step, or a screen a step opens. */
export type DoctorOnboardingScreen = DoctorOnboardingStep | DoctorOnboardingSubScreen;

export type DoctorOnboardingStage = 0 | 1 | 2;

/** The sign-up's address, the application's route (`/doctor/onboarding`). */
export const DOCTOR_ONBOARDING_PATH = '/doctor/onboarding';

/**
 * 🔴 D-W3-28: every page's address under the sign-up, a CLOSED list — the application's routes (P-W3 Σ-1), so a link
 * opens the same screen in both; anything else is a 404.
 */
const SCREEN_PATHS = {
	overview: '',
	'stage-1': 'stage/1',
	basic: 'basic',
	email: 'email',
	'email-code': 'email/code',
	specialty: 'specialty',
	'specialty-list': 'specialty/list',
	'stage-2': 'stage/2',
	location: 'location',
	'address-search': 'location/search',
	'address-confirm': 'location/confirm',
	pin: 'location/pin',
	office: 'office',
	amenities: 'amenities',
	payments: 'payments',
	price: 'price',
	calendar: 'calendar',
	'stage-3': 'stage/3',
	terms: 'terms',
	access: 'access',
	done: 'done'
} as const satisfies Record<DoctorOnboardingScreen, string>;

const STAGE_STEPS: Record<DoctorOnboardingStage, readonly DoctorOnboardingStep[]> = {
	0: ['stage-1', 'basic', 'email', 'email-code', 'specialty'],
	1: [
		'stage-2',
		'location',
		'address-confirm',
		'pin',
		'office',
		'amenities',
		'payments',
		'price',
		'calendar'
	],
	2: ['stage-3', 'terms', 'access']
};

const EMAIL_STEPS: readonly DoctorOnboardingStep[] = ['email', 'email-code'];

/** Where each missing section is answered: «Συνέχεια» opens the first one (contract §3.6, `missing[0]`). */
const SECTION_STEPS: Record<DoctorOnboardingSection, DoctorOnboardingStep> = {
	BASIC_INFO: 'basic',
	CONTACT_EMAIL: 'email',
	PROFESSIONAL: 'specialty',
	OFFICE_ADDRESS: 'location',
	OFFICE_PHONE: 'office',
	OFFICE_PAYMENTS: 'payments',
	SERVICE_PRICING: 'price',
	CALENDAR: 'calendar',
	LIABILITY: 'terms',
	TERMS: 'terms',
	ACTIVATION_INTENT: 'access'
};

/** The address of `screen` (without the language): `/doctor/onboarding`, `/doctor/onboarding/location/pin` … */
export function doctorOnboardingPath(screen: DoctorOnboardingScreen): string {
	const rest = SCREEN_PATHS[screen];
	return rest ? `${DOCTOR_ONBOARDING_PATH}/${rest}` : DOCTOR_ONBOARDING_PATH;
}

/**
 * 🔴 D-W3-28, U-65.6: the page a route's rest (`[...step]`) names, from the closed list only; `undefined` for anything
 * else (a guess, a path out, a step one level too deep), which is the route's 404.
 */
export function readDoctorOnboardingScreen(
	rest: string | null | undefined
): DoctorOnboardingScreen | undefined {
	const value = rest ?? '';
	return (Object.keys(SCREEN_PATHS) as DoctorOnboardingScreen[]).find(
		(screen) => SCREEN_PATHS[screen] === value
	);
}

/** Whether `screen` is a screen a step opens (the specialties' list, the address search). */
export function isDoctorOnboardingSubScreen(
	screen: DoctorOnboardingScreen
): screen is DoctorOnboardingSubScreen {
	return Object.hasOwn(DOCTOR_ONBOARDING_SUB_SCREENS, screen);
}

/** The step a screen belongs to: itself, or the step that opens it. */
export function doctorOnboardingStepOf(screen: DoctorOnboardingScreen): DoctorOnboardingStep {
	return isDoctorOnboardingSubScreen(screen) ? DOCTOR_ONBOARDING_SUB_SCREENS[screen] : screen;
}

/** Record §6.4: the contact email is asked only when the account has none verified (`CONTACT_EMAIL` missing). */
export function needsContactEmail(progress: Pick<DoctorOnboardingProgress, 'missing'> | undefined) {
	return progress?.missing.includes('CONTACT_EMAIL') ?? false;
}

/** The steps this account walks: the two email screens only while its contact email is missing. */
function sequenceOf(needsEmail: boolean, walk: DoctorOnboardingWalk): DoctorOnboardingStep[] {
	return WALKS[walk].filter((step) => needsEmail || !EMAIL_STEPS.includes(step));
}

/** The stage a step belongs to, or `null` for the overview and the end, which carry no bar. */
export function readDoctorOnboardingStage(
	step: DoctorOnboardingStep
): DoctorOnboardingStage | null {
	return ([0, 1, 2] as const).find((stage) => STAGE_STEPS[stage].includes(step)) ?? null;
}

/**
 * The bar under a step (the prototype's `bar()`): its stage, and how far into it this step is — its place over the
 * stage's length, counting the two email screens only for an account asked them (record §6.3: the segments before
 * full, this one partly, the ones after empty).
 */
export function readDoctorOnboardingFill(
	step: DoctorOnboardingStep,
	needsEmail: boolean,
	walk: DoctorOnboardingWalk = 'own'
): { stage: DoctorOnboardingStage; fill: number } | null {
	const stage = readDoctorOnboardingStage(step);
	if (stage === null) return null;
	const inStage = WALKS[walk].filter(
		(candidate) =>
			STAGE_STEPS[stage].includes(candidate) &&
			(needsEmail || EMAIL_STEPS.includes(step) || !EMAIL_STEPS.includes(candidate))
	);
	return { stage, fill: (inStage.indexOf(step) + 1) / inStage.length };
}

/** The step after `step` for this account; `done` after the last. A `ready` sign-up has only the terms after its code. */
export function nextDoctorOnboardingStep(
	step: DoctorOnboardingStep,
	needsEmail: boolean,
	walk: DoctorOnboardingWalk = 'own'
): DoctorOnboardingStep {
	if (walk === 'ready' && step === 'email-code') return 'terms';
	const sequence = sequenceOf(needsEmail || EMAIL_STEPS.includes(step), walk);
	return sequence[sequence.indexOf(step) + 1] ?? 'done';
}

/** The step before `step` for this account: where «Πίσω» lands on a page opened with no history (a link, a reload). */
export function previousDoctorOnboardingStep(
	step: DoctorOnboardingStep,
	needsEmail: boolean,
	walk: DoctorOnboardingWalk = 'own'
): DoctorOnboardingStep {
	const sequence = sequenceOf(needsEmail || EMAIL_STEPS.includes(step), walk);
	return sequence[sequence.indexOf(step) - 1] ?? 'overview';
}

/**
 * Wave 7.2 · screen 150: what a sign-up still lacks of whoever walks it, in that walk's order. The team cannot give the
 * terms' acceptance nor a code, so an address it wrote (`notificationEmailMasked`) is its part done; the doctor's own list
 * stays the server's.
 */
export function missingOfWalk(
	progress: Pick<DoctorOnboardingProgress, 'missing' | 'contactEmail'>,
	walk: DoctorOnboardingWalk
): DoctorOnboardingSection[] {
	if (walk !== 'on-behalf') return progress.missing;
	const order = WALKS[walk];
	return progress.missing
		.filter(
			(section) =>
				section !== 'TERMS' &&
				(section !== 'CONTACT_EMAIL' || progress.contactEmail.notificationEmailMasked === null)
		)
		.sort((one, other) => order.indexOf(SECTION_STEPS[one]) - order.indexOf(SECTION_STEPS[other]));
}

/** What the doctor alone gives, whoever filled in the rest: the terms' acceptance and the code of the contact email. */
const DOCTORS_OWN_PART: readonly DoctorOnboardingSection[] = ['CONTACT_EMAIL', 'TERMS'];

/**
 * Wave 7.2 · screen 150 (§Η.3: «χωρίς να ξαναγράψει τίποτα»): a sign-up in progress with what to turn on answered and only the
 * doctor's own part missing. In a doctor's own walk that answer is written with the end, so none looks like this.
 */
export function isLeftToTheDoctor(
	progress: Pick<DoctorOnboardingProgress, 'state' | 'missing' | 'activationIntent'>
): boolean {
	return (
		progress.state === 'IN_PROGRESS' &&
		progress.activationIntent !== null &&
		progress.missing.length > 0 &&
		progress.missing.every((section) => DOCTORS_OWN_PART.includes(section))
	);
}

/** Where «Συνέχεια» resumes a sign-up (P-B3 Σ-24, one rule in app and web): the first missing section's screen. */
export function resumeDoctorOnboardingStep(
	progress: Pick<DoctorOnboardingProgress, 'missing'>,
	walk: DoctorOnboardingWalk = 'own'
): DoctorOnboardingStep {
	const [first] = progress.missing;
	return first ? SECTION_STEPS[first] : walk === 'own' ? 'access' : 'terms';
}

/**
 * The last page that answers each section: the email's code, the address's pin (its two screens before it write
 * nothing), the terms with the insurance. A page up to it may be open while the section is still missing.
 */
const SECTION_LAST_STEPS: Record<DoctorOnboardingSection, DoctorOnboardingStep> = {
	...SECTION_STEPS,
	CONTACT_EMAIL: 'email-code',
	OFFICE_ADDRESS: 'pin'
};

/**
 * P-W3 §3.3.3: a page opened straight from a link lies beyond what the server holds — after the last page of the first
 * section still missing. Its writes would need the earlier ones, so the first missing step opens instead. The overview
 * and the end are never beyond; nothing missing is never beyond. A step the walk does not have always is.
 */
export function isDoctorOnboardingBeyondProgress(
	screen: DoctorOnboardingScreen,
	progress: Pick<DoctorOnboardingProgress, 'missing'>,
	walk: DoctorOnboardingWalk = 'own'
): boolean {
	const step = doctorOnboardingStepOf(screen);
	const [first] = progress.missing;
	if (step === 'overview' || step === 'done') return false;
	const order = WALKS[walk];
	if (!order.includes(step)) return true;
	if (!first) return false;
	const last = SECTION_LAST_STEPS[first];
	return order.indexOf(step) > order.indexOf(order.includes(last) ? last : SECTION_STEPS[first]);
}

/**
 * 🔴 U-183.5 · D-W51-17 (wave 5.1, screen 64): the rows of the application's page, each the step its «Επεξεργασία» opens,
 * in the three stages' sections (`64-switch/sw.js:121-139`).
 */
export const DOCTOR_APPLICATION_SECTIONS = [
	['basic', 'email', 'specialty'],
	['location', 'office', 'amenities', 'payments', 'price', 'calendar'],
	['terms', 'access']
] as const satisfies readonly (readonly DoctorOnboardingStep[])[];

export type DoctorApplicationRow = (typeof DOCTOR_APPLICATION_SECTIONS)[number][number];

/** Every page an edit may stand on: the rows' steps, the screens they open, and their sub-flows' next steps. */
const EDITABLE_SCREENS: readonly DoctorOnboardingScreen[] = [
	...DOCTOR_APPLICATION_SECTIONS.flat(),
	'email-code',
	'specialty-list',
	'address-search',
	'address-confirm',
	'pin'
];

/** Whether «Επεξεργασία» may open `screen` (never the overview, a stage's intro or the end). */
export function isDoctorOnboardingEditable(screen: DoctorOnboardingScreen): boolean {
	return EDITABLE_SCREENS.includes(screen);
}

/** The sub-flows that keep their order within one edit (email ⇒ its code; the address ⇒ its confirmation ⇒ the pin). */
const EDIT_NEXT: Partial<Record<DoctorOnboardingStep, DoctorOnboardingStep>> = {
	email: 'email-code',
	location: 'address-confirm',
	'address-confirm': 'pin'
};

/** The page after `step` within one edit, or `null`: the edit ends here, saved, back on the application's page. */
export function nextDoctorOnboardingEditStep(
	step: DoctorOnboardingStep
): DoctorOnboardingStep | null {
	return EDIT_NEXT[step] ?? null;
}

/** The address an edit's page stands at: its own, with `?edit=1` (the application's own query, nothing of a person). */
export function doctorOnboardingEditPath(screen: DoctorOnboardingScreen): string {
	return `${doctorOnboardingPath(screen)}?edit=1`;
}
