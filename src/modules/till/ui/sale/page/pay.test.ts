import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { goto } from '$app/navigation';
import { tillStationStorageKey } from '$shared/config/env';
import { writeTillStation } from '$shared/storage/till-station-storage';
import {
	CART,
	CART_PATH,
	ECR,
	IPHONE,
	MENU,
	SEAT,
	STATION,
	STATIONS_PATH,
	SUNMI,
	TERMINALS,
	openPay,
	words
} from './pay.sample';

const NOW = new Date('2026-11-14T10:00:00.000Z');
const ready = () => screen.findByTestId('till-sale-pay-methods');
const nb = (text: string) => text.replace(/\u00a0/gu, ' ');

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
	vi.mocked(goto).mockClear();
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	window.localStorage.clear();
});

// Rewritten by D-W62-EC (card w62-w14b, round B of 115): «the gate CLOSED» — the gate is gone; the presses are in
// `pay-open.test.ts`, stubbed.
describe('🔴 screen 112 «Πληρωμή» (wave 6.2, card w62-w11; D-W62-B8 … BD, EC)', () => {
	it('🔴 D-W62-BD (negative): opening 112 only reads — the receipt, the readiness, the office’s devices and WebECR terminals; no station, no checkout, nothing stored', async () => {
		const { calls, writes } = openPay();
		await ready();
		expect(writes()).toEqual([]);
		expect(new Set(calls.map((call) => call.path))).toEqual(
			new Set([
				CART_PATH,
				'/doctor/activation/readiness',
				'/erp-financial-settings/office/card-terminals',
				'/erp-financial-settings/doctor/webecr-terminals'
			])
		);
		expect(window.localStorage.getItem(tillStationStorageKey)).toBeNull();
	});

	it('D-W62-B8 (`q12=cash`): «‹» below 744 to 107, the series with its number in bold, «Πληρωμή», the payable large with «2 είδη · Ιδιώτης», the foot; the card «Πληρωτέο» and the bar', async () => {
		openPay();
		await ready();
		const back = screen.getByTestId('till-sale-pay-back');
		expect(back).toHaveAttribute('href', `/doctor/till-sale/${CART}`);
		expect(back).toHaveAccessibleName('Πίσω στην απόδειξη');
		expect(back.parentElement).toHaveClass('tablet:hidden');
		expect(words(screen.getByTestId('till-sale-pay-eyebrow'))).toBe(
			'Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α 129'
		);
		expect(screen.getByTestId('till-sale-pay-number').tagName).toBe('B');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Πληρωμή');
		expect(screen.getByTestId('till-sale-pay-amount')).toHaveClass('tablet:hidden');
		expect(nb(words(screen.getByTestId('till-sale-pay-amount')))).toBe('90,00 € 2 είδη · Ιδιώτης');
		expect(screen.getByTestId('till-sale-pay-foot')).toHaveTextContent(
			'Η απόδειξη παίρνει τον αριθμό ΑΠΥ-Α 129 μόλις εκδοθεί.'
		);
		expect(nb(words(screen.getByTestId('till-sale-pay-total')))).toBe(
			'Πληρωτέο 90,00 € 2 είδη · Ιδιώτης Έκδοση απόδειξης'
		);
		expect(screen.getByTestId('till-sale-pay-total').parentElement).toHaveClass(
			'hidden',
			'tablet:block'
		);
		expect(screen.getByTestId('till-sale-pay-columns')).toHaveClass('split:grid');
		const bar = screen.getByTestId('till-sale-pay-bar');
		expect(bar).toHaveClass('tablet:hidden');
		expect(nb(words(bar))).toBe('90,00 € Ιδιώτης Έκδοση');
		expect(document.body.innerHTML).not.toMatch(/hover:(?:bg|text|border)-/u);
	});

	// Rewritten by D-W62-EC (card w62-w14b): «OFF while the gate is closed» — nothing locking them, they are on (live, the
	// orchestrator stops AT the button, D-W62-EG); opening still writes nothing.
	it('🔴 D-W62-EC: «Έκδοση απόδειξης» / «Έκδοση» are ON when nothing locks them — opening writes nothing', async () => {
		const { writes } = openPay();
		await ready();
		expect(screen.getByTestId('till-sale-pay-action')).toBeEnabled();
		expect(screen.getByTestId('till-sale-pay-bar-action')).toBeEnabled();
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-B9 (`q12=cash`): only the ways that work, in their order — one «Κάρτα», never «Επιταγή» switched off or «Επί πιστώσει» not set up; «Μετρητά» chosen with «Δόθηκαν»', async () => {
		openPay();
		await ready();
		const rows = within(screen.getByTestId('till-sale-pay-methods')).getAllByRole('radio');
		expect(rows.map((row) => row.dataset.testid)).toEqual([
			'till-sale-pay-method-cash',
			'till-sale-pay-method-pos',
			'till-sale-pay-method-iris',
			'till-sale-pay-method-deposit',
			'till-sale-pay-method-iris-remote'
		]);
		expect(screen.getByTestId('till-sale-pay-method-cash')).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByTestId('till-sale-pay-given-field')).toBeInTheDocument();
		expect(screen.queryByTestId('till-sale-pay-where')).toBeNull();
	});

	it('D-W62-B9 (`q12=cashgiven`): «Δόθηκαν 100» ⇒ «Ρέστα 10,00 €», 50 ⇒ «Λιγότερα από το πληρωτέο (90,00 €).» in red; a letter is not kept', async () => {
		openPay();
		await ready();
		const given = screen.getByTestId('till-sale-pay-given-field');
		await fireEvent.input(given, { target: { value: '100' } });
		expect(nb(words(screen.getByTestId('till-sale-pay-given-note')))).toBe('Ρέστα 10,00 €');
		await fireEvent.input(given, { target: { value: '50a' } });
		const note = screen.getByTestId('till-sale-pay-given-note');
		expect(nb(words(note))).toBe('Λιγότερα από το πληρωτέο (90,00 €).');
		expect(note).toHaveClass('text-danger-text');
		expect(given).toHaveValue('50');
	});

	// Rewrites «Στη {συσκευή}, μόλις πληρωθεί.» by D-W62-BJ.3 (card w62-w11b): the device is named in «», after «Στη συσκευή».
	it('🔴 D-W62-BA · D-W62-BJ (`q12=card` · `carddev`): «Κάρτα» ⇒ «Πού πληρώνει η κάρτα» — the WebECR terminal, then the office’s devices by name and provider; «Χρέωση 90,00 €» / «Χρέωση»; never «Στο κινητό μου»; a device that prints ⇒ «Στη συσκευή «{όνομα}», μόλις πληρωθεί.»', async () => {
		openPay();
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-pos'));
		const where = screen.getByTestId('till-sale-pay-where');
		expect(
			within(where)
				.getAllByRole('radio')
				.map((row) => row.dataset.testid)
		).toEqual([
			`till-sale-pay-where-terminal:${ECR}`,
			`till-sale-pay-where-device:${SUNMI}`,
			`till-sale-pay-where-device:${IPHONE}`
		]);
		expect(words(where)).toBe(
			'Ρεσεψιόν · WebECR Το ποσό εμφανίζεται στο τερματικό του ιατρείου. Ταμείο ιατρείου · Viva Η πληρωμή ανοίγει στη συσκευή· εδώ περιμένετε το αποτέλεσμα. iPhone 15 ιατρείου · Viva Η πληρωμή ανοίγει στο κινητό· εδώ περιμένετε το αποτέλεσμα.'
		);
		expect(screen.getByText('Πού πληρώνει η κάρτα')).toBeInTheDocument();
		expect(screen.getByTestId(`till-sale-pay-where-terminal:${ECR}`)).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(nb(words(screen.getByTestId('till-sale-pay-action')))).toBe('Χρέωση 90,00 €');
		expect(words(screen.getByTestId('till-sale-pay-bar-action'))).toBe('Χρέωση');
		expect(screen.queryByTestId('till-sale-pay-given-field')).toBeNull();
		expect(document.body.textContent).not.toMatch(/Στο κινητό μου|Σε αυτή τη συσκευή/u);
		await fireEvent.click(screen.getByTestId(`till-sale-pay-where-device:${SUNMI}`));
		expect(screen.getByTestId('till-sale-pay-delivery-PRINT')).toHaveTextContent(
			'Στη συσκευή «Ταμείο ιατρείου», μόλις πληρωθεί.'
		);
		await fireEvent.click(screen.getByTestId(`till-sale-pay-where-device:${IPHONE}`));
		expect(screen.getByTestId('till-sale-pay-delivery-PRINT')).toHaveTextContent(
			'Από τον browser, στον εκτυπωτή του υπολογιστή.'
		);
	});

	it('D-W62-BA (`q12=iris`): «IRIS» ⇒ «Πού εμφανίζεται το QR» with the devices of its provider; its line under it', async () => {
		openPay();
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-iris'));
		expect(screen.getByText('Πού εμφανίζεται το QR')).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-pay-method-iris')).toHaveTextContent(
			'Ο ασθενής πληρώνει με QR από την εφαρμογή της τράπεζάς του.'
		);
		expect(
			within(screen.getByTestId('till-sale-pay-where'))
				.getAllByRole('radio')
				.map((row) => row.dataset.testid)
		).toEqual([`till-sale-pay-where-device:${SUNMI}`, `till-sale-pay-where-device:${IPHONE}`]);
	});

	it('D-W62-B9 (`q12=deposit` · `irisr` · `irisrref`): «Κατάθεση σε λογαριασμό» with its line; «IRIS από απόσταση» with «Αναφορά της τράπεζας · προαιρετικά» (40) and its help', async () => {
		openPay();
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-deposit'));
		expect(screen.getByTestId('till-sale-pay-method-deposit')).toHaveTextContent(
			'Ο ασθενής έχει ήδη καταθέσει στον λογαριασμό σας.'
		);
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-iris-remote'));
		const reference = screen.getByTestId('till-sale-pay-reference-field');
		expect(reference).toHaveAttribute('maxlength', '40');
		await fireEvent.input(reference, { target: { value: 'IRIS 4827 1936' } });
		expect(reference).toHaveValue('IRIS 4827 1936');
		expect(screen.getByTestId('till-sale-pay-reference-note')).toHaveTextContent(
			'Για να βρίσκετε την πληρωμή στην τράπεζα. Αν δεν έχει πληρώσει ακόμη, διαλέξτε «Επί πιστώσει».'
		);
		expect(words(screen.getByTestId('till-sale-pay-action'))).toBe('Έκδοση απόδειξης');
	});

	it('🔴 D-W62-BB (`q12=sms` · `invoice` · `smsnew` · `email`): Print by default for a private one; SMS to the patient’s mobile MASKED; Email to the business’s MASKED; a field otherwise; never a whole value', async () => {
		openPay();
		await ready();
		expect(screen.getByTestId('till-sale-pay-delivery-PRINT')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(words(screen.getByTestId('till-sale-pay-deliveries'))).toBe(
			'Εκτύπωση Από τον browser, στον εκτυπωτή του υπολογιστή. SMS Μένουν 240 SMS Email'
		);
		await fireEvent.click(screen.getByTestId('till-sale-pay-delivery-SMS'));
		expect(screen.getByTestId('till-sale-pay-sms-field')).toHaveAttribute('maxlength', '20');
		await fireEvent.click(screen.getByTestId('till-sale-pay-delivery-EMAIL'));
		expect(screen.getByTestId('till-sale-pay-email-field')).toHaveAttribute('maxlength', '254');
		cleanup();
		openPay({ patient: true });
		await ready();
		expect(screen.getByTestId('till-sale-pay-delivery-SMS')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(screen.getByTestId('till-sale-pay-delivery-SMS')).toHaveTextContent(
			'Στο κινητό της/του Σοφία Ρήγα: +30 69•• ••• 001 · μένουν 240 SMS'
		);
		expect(screen.queryByTestId('till-sale-pay-sms-field')).toBeNull();
		expect(document.body.textContent).not.toMatch(/6971000001/u);
		cleanup();
		openPay({ business: true });
		await ready();
		expect(screen.getByTestId('till-sale-pay-delivery-EMAIL')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(screen.getByTestId('till-sale-pay-delivery-EMAIL')).toHaveTextContent(
			'Στο email του πελάτη: f***o@example.test'
		);
		expect(document.body.textContent).not.toMatch(/farmakeio@example\.test/u);
	});

	it('D-W62-BB · D-W62-BJ (negative): SMS that cannot go now (`unitsLeft` 0, `available: false`) is off with the server’s reason, no count — Print then by default', async () => {
		openPay({ patient: true, sms: { available: false, reason: 'NO_SMS_UNITS', unitsLeft: 0 } });
		await ready();
		const sms = screen.getByTestId('till-sale-pay-delivery-SMS');
		expect(sms).toBeDisabled();
		expect(words(sms)).toBe('SMS Δεν έχετε διαθέσιμα SMS. Μπορείτε να τη στείλετε με email.');
		expect(screen.getByTestId('till-sale-pay-delivery-PRINT')).toHaveAttribute(
			'aria-checked',
			'true'
		);
	});

	it('🔴 D-W62-BJ: the receipt provider sends the SMS (`unitsLeft: null`) — «Στο κινητό της/του {όνομα}: {κινητό κρυμμένο}» with no count; without a stored mobile no second line; never «Μένουν 0 SMS»', async () => {
		const provider = { available: true, reason: null, unitsLeft: null };
		openPay({ patient: true, sms: provider });
		await ready();
		const sms = screen.getByTestId('till-sale-pay-delivery-SMS');
		expect(sms).toHaveAttribute('aria-checked', 'true');
		expect(sms).toBeEnabled();
		expect(words(sms)).toBe('SMS Στο κινητό της/του Σοφία Ρήγα: +30 69•• ••• 001');
		expect(document.body.textContent).not.toMatch(/6971000001|μένουν|Μένουν/u);
		cleanup();
		openPay({ sms: provider });
		await ready();
		expect(words(screen.getByTestId('till-sale-pay-deliveries'))).toBe(
			'Εκτύπωση Από τον browser, στον εκτυπωτή του υπολογιστή. SMS Email'
		);
		cleanup();
		openPay({ patient: true, sms: provider }, 'pay', false, 'en');
		await ready();
		expect(words(screen.getByTestId('till-sale-pay-delivery-SMS'))).toBe(
			"SMS To Σοφία Ρήγα's mobile: +30 69•• ••• 001"
		);
	});

	it('🔴 D-W62-BJ: the platform sends it (`unitsLeft` a number) — «… · μένουν {ν} SMS» / «Μένουν {ν} SMS» with the server’s count', async () => {
		openPay({ patient: true, sms: { available: true, reason: null, unitsLeft: 3 } });
		await ready();
		expect(words(screen.getByTestId('till-sale-pay-delivery-SMS'))).toBe(
			'SMS Στο κινητό της/του Σοφία Ρήγα: +30 69•• ••• 001 · μένουν 3 SMS'
		);
		cleanup();
		openPay({ sms: { available: true, reason: null, unitsLeft: 1 } });
		await ready();
		expect(words(screen.getByTestId('till-sale-pay-delivery-SMS'))).toBe('SMS Μένουν 1 SMS');
	});

	// Rewritten by w64-w6c (D-W64-6H): the note says «Ο πάροχος δεν δέχεται αποδείξεις» and the block's reason (before: «…
	// αποδείξεις τώρα», «Η σύνδεση με τον πάροχο θέλει έλεγχο. …»); a reason not read (here no bundle) is «anything else».
	it('🔴 D-W62-BC (`q12=blocked`): the provider’s block — the note with «Σύνδεση παρόχου» (101), the button off with its reason', async () => {
		openPay({ blockers: ['ACCOUNT_BLOCKED'] });
		await ready();
		const note = screen.getByTestId('till-sale-pay-blocked');
		expect(note).toHaveTextContent('Ο πάροχος δεν δέχεται αποδείξεις');
		expect(note).not.toHaveTextContent('αποδείξεις τώρα');
		expect(note).toHaveTextContent(
			'Μέχρι να λυθεί, δεν εκδίδεται καμία απόδειξη. Η απόδειξη μένει ανοιχτή και εκδίδεται μόλις λυθεί.'
		);
		expect(screen.getByTestId('till-sale-pay-blocked-action')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider'
		);
		expect(screen.getByTestId('till-sale-pay-action')).toBeDisabled();
		expect(screen.getByTestId('till-sale-pay-why')).toHaveTextContent(
			'Ο πάροχος δεν δέχεται αποδείξεις'
		);
		expect(screen.getByTestId('till-sale-pay-bar-count')).toHaveTextContent(
			'Ο πάροχος θέλει έλεγχο'
		);
	});

	it('🔴 D-W62-BJ: 112’s bar below 744 says the series waiting, missing, the receipt closed in short words — the long ones stay under the button', async () => {
		const cases: [string, string, string][] = [
			['SERIES_BUSY', 'Ένα άλλο παραστατικό της σειράς', 'Η σειρά περιμένει'],
			['SERIES_MISSING', 'Επιλέξτε πρώτα σειρά παραστατικών.', 'Λείπει η σειρά'],
			['CART_NOT_ACTIVE', 'Αυτή η πώληση έχει ήδη κλείσει.', 'Η απόδειξη έκλεισε']
		];
		for (const [blocker, long, short] of cases) {
			cleanup();
			openPay({ blockers: [blocker] });
			await ready();
			expect(screen.getByTestId('till-sale-pay-why'), blocker).toHaveTextContent(long);
			expect(words(screen.getByTestId('till-sale-pay-bar-count')), blocker).toBe(short);
			expect(screen.getByTestId('till-sale-pay-bar-action')).toBeDisabled();
		}
		cleanup();
		openPay({ blockers: ['SERIES_BUSY'] }, 'pay', false, 'en');
		await ready();
		expect(words(screen.getByTestId('till-sale-pay-bar-count'))).toBe('The series is waiting');
	});

	it('🔴 D-W62-B9 · BC (`q12=carddown`): the card provider down — «Κάρτα» off, the note «Η κάρτα δεν είναι διαθέσιμη τώρα», it opens with the first that works', async () => {
		openPay({
			ways: MENU.map((way) =>
				way.method === 'pos'
					? { ...way, available: false, unavailableReason: 'PROVIDER_DOWN' }
					: way
			)
		});
		await ready();
		expect(screen.getByTestId('till-sale-pay-card-down')).toHaveTextContent(
			'Η κάρτα δεν είναι διαθέσιμη τώρα'
		);
		expect(screen.getByTestId('till-sale-pay-card-down')).toHaveTextContent(
			'Ο πάροχος κάρτας δεν απαντά. Διαλέξτε άλλο τρόπο ή δοκιμάστε ξανά σε λίγο.'
		);
		expect(screen.getByTestId('till-sale-pay-method-pos')).toBeDisabled();
		expect(screen.getByTestId('till-sale-pay-method-cash')).toHaveAttribute('aria-checked', 'true');
	});

	it('D-W62-B8 (negative): a read of the office that fails says so with «Δοκιμάστε ξανά» and writes nothing', async () => {
		const { writes } = openPay({ failTerminals: true });
		// The read tries once more (121's rule), then says so.
		const error = await screen.findByTestId('till-sale-pay-error', {}, { timeout: 4000 });
		expect(error).toHaveTextContent('Δοκιμάστε ξανά');
		expect(screen.queryByTestId('till-sale-pay-methods')).toBeNull();
		expect(writes()).toEqual([]);
	});

	it('English (`/en`): the same page in the application’s words', async () => {
		openPay({}, 'pay', false, 'en');
		await ready();
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Payment');
		expect(words(screen.getByTestId('till-sale-pay-delivery-PRINT'))).toBe(
			"Print From the browser, on the computer's printer."
		);
		expect(screen.getByText('Payment method')).toBeInTheDocument();
		expect(words(screen.getByTestId('till-sale-pay-action'))).toBe('Issue receipt');
	});
});

// Rewritten by D-W62-EC (card w62-w14b, round B of 115): «the gate CLOSED» — 107's «Πληρωμή» is 112's link when nothing
// locks it.
describe('🔴 D-W62-B7 · D-W62-BG · EC · 107’s «Πληρωμή» (card w62-w11)', () => {
	it('🔴 D-W62-B7 · D-W62-EC: «Πληρωμή» in «Σύνολο» (from 744) and in the bar (below 744) — the link to 112 when nothing locks it', async () => {
		openPay({}, 'cart');
		await screen.findByTestId('till-sale-total');
		const pay = screen.getByTestId('till-sale-total-pay');
		expect(pay.tagName).toBe('A');
		expect(pay).toHaveAttribute('href', `/doctor/till-sale/${CART}/pay`);
		expect(pay).toHaveTextContent('Πληρωμή');
		expect(pay).toHaveClass('hidden', 'tablet:inline-flex');
		expect(screen.getByTestId('till-sale-bar-pay')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/pay`
		);
		expect(screen.queryByTestId('till-sale-total-why')).toBeNull();
		expect(screen.getByTestId('till-sale-bar-count')).toHaveTextContent('2 είδη');
	});

	// Rewrites «SERIES_MISSING keeps its long words in the bar» by D-W62-BJ.2 (card w62-w11b): every lock has short ones.
	it('🔴 D-W62-B7 · D-W62-BG · D-W62-BJ: ONE reason for each `checkoutBlocker` — long under «Πληρωμή» from 744, short in the bar below 744 (the series waiting, missing, the receipt closed too)', async () => {
		const cases: [string, string, string][] = [
			['CART_EMPTY', 'Προσθέστε ένα είδος ή ένα ποσό.', 'Άδεια απόδειξη'],
			['COUNTERPART_REQUIRED', 'Το τιμολόγιο θέλει επιχείρηση με ΑΦΜ.', 'Λείπει ο πελάτης'],
			['CART_RULES', 'Μια γραμμή ξεπερνά το όριο του είδους.', 'Γραμμή πάνω από όριο'],
			['TAX_ANSWER_MISSING', 'Απαντήστε για την παρακράτηση φόρου.', 'Λείπει απάντηση για φόρο'],
			// Rewritten by w64-w6c (D-W64-6H): «Ο πάροχος δεν δέχεται αποδείξεις» (before: «… θέλει έλεγχο»).
			['ACCOUNT_BLOCKED', 'Ο πάροχος δεν δέχεται αποδείξεις', 'Ο πάροχος θέλει έλεγχο'],
			[
				'SERIES_BUSY',
				'Ένα άλλο παραστατικό της σειράς δεν έχει ολοκληρωθεί ακόμη. Περιμένετε λίγο και δοκιμάστε ξανά.',
				'Η σειρά περιμένει'
			],
			['SERIES_MISSING', 'Επιλέξτε πρώτα σειρά παραστατικών.', 'Λείπει η σειρά'],
			[
				'CART_NOT_ACTIVE',
				'Αυτή η πώληση έχει ήδη κλείσει. Ανοίξτε ξανά το ταμείο για νέα.',
				'Η απόδειξη έκλεισε'
			]
		];
		for (const [blocker, long, short] of cases) {
			cleanup();
			openPay({ blockers: [blocker] }, 'cart');
			await screen.findByTestId('till-sale-total');
			const why = await screen.findByTestId('till-sale-total-why');
			expect(why, blocker).toHaveTextContent(long);
			expect(why).toHaveClass('hidden', 'tablet:block');
			expect(screen.getByTestId('till-sale-bar-count'), blocker).toHaveTextContent(short);
			expect(screen.getByTestId('till-sale-total-pay')).toBeDisabled();
		}
	});

	it('D-W62-B7: no connection comes first — «Δεν υπάρχει σύνδεση στο διαδίκτυο» / «Χωρίς σύνδεση»', async () => {
		openPay({ blockers: ['CART_EMPTY'] }, 'cart', true);
		await screen.findByTestId('till-sale-total');
		await waitFor(() =>
			expect(screen.getByTestId('till-sale-total-why')).toHaveTextContent(
				'Δεν υπάρχει σύνδεση στο διαδίκτυο'
			)
		);
		expect(screen.getByTestId('till-sale-bar-count')).toHaveTextContent('Χωρίς σύνδεση');
	});
});

describe('🔴 D-W63-23 · D-W63-27 · 112 and this browser’s own station (wave 6.3, card w63-w2, screen 125 ⇒ 112)', () => {
	/** This browser's station in the office as the list writes it — «Τυπώνει αποδείξεις» on or off. */
	const own = (prints: boolean) => ({
		id: STATION,
		stationName: 'Υπολογιστής ρεσεψιόν',
		stationType: 'BROWSER_CLIENT',
		platform: 'web',
		browserColorPrintEnabled: prints,
		thermalPrintEnabled: false,
		deviceKey: null,
		printerAttention: false
	});

	it('🔴 D-W63-27: «Τυπώνει αποδείξεις» off in this browser — no «Εκτύπωση»; SMS first; the office’s list read once, nothing written', async () => {
		writeTillStation(SEAT, STATION);
		const { calls, writes } = openPay({ devices: [own(false)] });
		await ready();
		expect(
			within(screen.getByTestId('till-sale-pay-deliveries'))
				.getAllByRole('radio')
				.map((row) => row.dataset.testid)
		).toEqual(['till-sale-pay-delivery-SMS', 'till-sale-pay-delivery-EMAIL']);
		expect(screen.getByTestId('till-sale-pay-delivery-SMS')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(screen.queryByTestId('till-sale-pay-delivery-PRINT')).toBeNull();
		expect(calls.filter((call) => call.path === STATIONS_PATH)).toHaveLength(1);
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W63-27 · D-W63-26: paid on a device that prints, «Εκτύπωση» comes back for that device alone', async () => {
		writeTillStation(SEAT, STATION);
		openPay({ devices: [own(false)] });
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-pos'));
		await fireEvent.click(screen.getByTestId(`till-sale-pay-where-device:${SUNMI}`));
		expect(screen.getByTestId('till-sale-pay-delivery-PRINT')).toHaveTextContent(
			'Στη συσκευή «Ταμείο ιατρείου», μόλις πληρωθεί.'
		);
		await fireEvent.click(screen.getByTestId(`till-sale-pay-where-device:${IPHONE}`));
		expect(screen.queryByTestId('till-sale-pay-delivery-PRINT')).toBeNull();
	});

	it('🔴 D-W63-23 · U-292.1: a WebECR terminal this browser’s station hides is not in «Πού πληρώνει η κάρτα»', async () => {
		writeTillStation(SEAT, STATION);
		openPay({
			devices: [own(true)],
			terminals: [{ ...TERMINALS[0], hiddenStationIds: [STATION] }]
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-pos'));
		expect(
			within(screen.getByTestId('till-sale-pay-where'))
				.getAllByRole('radio')
				.map((row) => row.dataset.testid)
		).toEqual([`till-sale-pay-where-device:${SUNMI}`, `till-sale-pay-where-device:${IPHONE}`]);
		expect(screen.getByTestId('till-sale-pay-delivery-PRINT')).toBeInTheDocument();
	});

	it('D-W62-BB (negative, unchanged): a browser that never paid here reads no list — «Εκτύπωση» from the browser, every terminal', async () => {
		const { calls } = openPay({ terminals: [{ ...TERMINALS[0], hiddenStationIds: [STATION] }] });
		await ready();
		expect(calls.some((call) => call.path === STATIONS_PATH)).toBe(false);
		expect(screen.getByTestId('till-sale-pay-delivery-PRINT')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-pos'));
		expect(screen.getByTestId(`till-sale-pay-where-terminal:${ECR}`)).toBeInTheDocument();
	});
});

describe('🔴 D-W63-52 · 112 follows «Αποστολή με email και SMS» (wave 6.3, card w63-w5, screen 128 ⇒ 112)', () => {
	const own = (prints: boolean) => ({
		id: STATION,
		stationName: 'Υπολογιστής ρεσεψιόν',
		stationType: 'BROWSER_CLIENT',
		platform: 'web',
		browserColorPrintEnabled: prints,
		thermalPrintEnabled: false,
		deviceKey: null,
		printerAttention: false
	});
	const rows = () =>
		within(screen.getByTestId('till-sale-pay-deliveries'))
			.getAllByRole('radio')
			.map((row) => row.dataset.testid);

	it('🔴 D-W63-52: a way the doctor keeps off is not shown (the cart’s `readiness.receiptDelivery`); every way open is the three of 6.2', async () => {
		openPay({ methods: ['PRINT', 'SMS'] });
		await ready();
		expect(rows()).toEqual(['till-sale-pay-delivery-PRINT', 'till-sale-pay-delivery-SMS']);
		expect(screen.queryByTestId('till-sale-pay-delivery-closed')).toBeNull();
		cleanup();
		openPay();
		await ready();
		expect(rows()).toEqual([
			'till-sale-pay-delivery-PRINT',
			'till-sale-pay-delivery-SMS',
			'till-sale-pay-delivery-EMAIL'
		]);
	});

	it('🔴 D-W63-52: this browser does not print and Email and SMS are off — «Εκτύπωση» unavailable, «Αυτή η συσκευή δεν τυπώνει…» with «Αποστολή με email και SMS», «Πληρωμή» locked; nothing written', async () => {
		writeTillStation(SEAT, STATION);
		const { writes } = openPay({ devices: [own(false)], methods: ['PRINT'] });
		await ready();
		expect(rows()).toEqual(['till-sale-pay-delivery-PRINT']);
		const print = screen.getByTestId('till-sale-pay-delivery-PRINT');
		expect(print).toBeDisabled();
		expect(print).toHaveAttribute('aria-checked', 'false');
		expect(words(screen.getByTestId('till-sale-pay-delivery-closed'))).toBe(
			'Αυτή η συσκευή δεν τυπώνει, και η αποστολή με email και SMS είναι κλειστή. Αποστολή με email και SMS'
		);
		expect(screen.getByTestId('till-sale-pay-delivery-closed-action')).toHaveAttribute(
			'href',
			'/doctor/till-settings/delivery'
		);
		expect(screen.getByTestId('till-sale-pay-action')).toBeDisabled();
		await fireEvent.click(screen.getByTestId('till-sale-pay-action'));
		expect(writes()).toEqual([]);
	});
});

describe('🔴 w64-w6c · D-W64-6H · 112’s closed «Πληρωμή» of a blocked account (wave 6.4, screen 135’s finding)', () => {
	it('🔴 w64-w6c · D-W64-6H (U-309): `NO_CREDITS` — «Ο πάροχος δεν δέχεται αποδείξεις», the reason since when and «… εκδίδεται μόλις λυθεί.»; never the provider’s text', async () => {
		const { calls } = openPay({
			blockers: ['ACCOUNT_BLOCKED'],
			account: { blocked: true, reason: 'NO_CREDITS', since: '2026-11-14T08:05:00.000Z' }
		});
		await ready();
		const note = screen.getByTestId('till-sale-pay-blocked');
		await waitFor(() => expect(note).toHaveTextContent('Τελείωσαν οι μονάδες'));
		expect(note).toHaveTextContent('Ο πάροχος δεν δέχεται αποδείξεις');
		expect(note).toHaveTextContent(
			'Τελείωσαν οι μονάδες στον πάροχο, από σήμερα 10:05. Μέχρι να ανανεωθούν, δεν εκδίδεται καμία απόδειξη. Η απόδειξη μένει ανοιχτή και εκδίδεται μόλις λυθεί.'
		);
		expect(note).not.toHaveTextContent('θέλει έλεγχο');
		expect(screen.getByTestId('till-sale-pay-action')).toBeDisabled();
		expect(calls.filter((call) => call.path === '/erp-financial-settings/bundle')).toHaveLength(1);
	});

	it('🔴 w64-w6c · D-W64-6H (negative): no block — no note and no read of the bundle', async () => {
		const { calls } = openPay({});
		await ready();
		expect(screen.queryByTestId('till-sale-pay-blocked')).toBeNull();
		expect(calls.some((call) => call.path === '/erp-financial-settings/bundle')).toBe(false);
	});
});
