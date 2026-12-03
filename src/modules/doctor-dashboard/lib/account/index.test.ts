import { describe, expect, it } from 'vitest';
import type { DoctorLicenceFacts } from '$modules/doctor-dashboard/api/account';
import { mapDoctorAccount } from '$modules/doctor-dashboard/api/account';
import {
	sampleAccount,
	sampleLicences
} from '$modules/doctor-dashboard/api/account/account.sample';
import {
	buildDoctorLicenceBox,
	buildDoctorLicenceRows,
	buildDoctorServices,
	doctorServiceAskedText,
	checkDoctorContractFile,
	doctorAccountFailureText,
	doctorContactCodeLead,
	doctorContactEmailRow,
	doctorContractFileName,
	doctorContractLine,
	doctorFileSize,
	doctorInsuranceExpiryProblem,
	doctorInsuranceRow,
	doctorLiabilityTeamLine,
	doctorTermsAcceptable,
	doctorTermsRow,
	isDoctorContactCode,
	isDoctorContactEmail,
	isDoctorContractData
} from './index';

/*
 * Wave 5.3 · screen 94 «Λογαριασμός γιατρού» (U-240, D-W53-108): what the page says of the facts. A fixed clock (D-W53-08:
 * Saturday 14/11/2026 12:40, Athens) — no rule here reads the device's.
 */
const NOW = Date.parse('2026-11-14T10:40:00.000Z');
const facts = (patch: Parameters<typeof sampleAccount>[0] = {}) => {
	const read = mapDoctorAccount(sampleAccount(patch));
	if (!read) throw new Error('the sample is an account');
	return read;
};
const ACTIVE = { status: 'ACTIVE' as const, endsAt: '2026-12-31T21:59:59.999Z' };
const licences = (): DoctorLicenceFacts[] => sampleLicences() as DoctorLicenceFacts[];

describe('buildDoctorLicenceBox (D-W53-108.2, U-185.2)', () => {
	it('active: «Ενεργή άδεια έως …» — and «Η επόμενη, για το 2027, είναι σε έλεγχο.» only with a licence under review that starts later', () => {
		expect(
			buildDoctorLicenceBox({
				marketplace: ACTIVE,
				notice: null,
				licences: licences(),
				now: NOW,
				locale: 'el'
			})
		).toEqual({
			kind: 'active',
			title: 'Ενεργή άδεια έως 31 Δεκεμβρίου 2026',
			line: 'Η επόμενη, για το 2027, είναι σε έλεγχο.'
		});
		const withoutPending = licences().filter((licence) => licence.status !== 'PENDING');
		expect(
			buildDoctorLicenceBox({
				marketplace: ACTIVE,
				notice: null,
				licences: withoutPending,
				now: NOW,
				locale: 'el'
			})
		).toEqual({ kind: 'active', title: 'Ενεργή άδεια έως 31 Δεκεμβρίου 2026', line: null });
		// (negative) a licence of the till under review is no «επόμενη» of the marketplace.
		const tillPending = [{ ...licences()[0], category: 'PAYMENTS' as const }];
		expect(
			buildDoctorLicenceBox({
				marketplace: ACTIVE,
				notice: null,
				licences: tillPending,
				now: NOW,
				locale: 'el'
			})?.line
		).toBeNull();
	});

	it('ending (the notice of the same 30 days as «Σήμερα»): «Η άδειά σας λήγει στις …» — «Η ανανέωση είναι ήδη σε έλεγχο.» only with one under review, else «Για ανανέωση, γράψτε μας.»', () => {
		const notice = { kind: 'EXPIRING' as const, endsAt: '2026-12-04T21:59:59.999Z' };
		expect(
			buildDoctorLicenceBox({
				marketplace: ACTIVE,
				notice,
				licences: licences(),
				now: NOW,
				locale: 'el'
			})
		).toEqual({
			kind: 'soon',
			title: 'Η άδειά σας λήγει στις 4 Δεκεμβρίου 2026',
			line: 'Μετά τη λήξη δεν θα εμφανίζεστε στην αναζήτηση και δεν θα δέχεστε νέα ραντεβού. Η ανανέωση είναι ήδη σε έλεγχο.'
		});
		const box = buildDoctorLicenceBox({
			marketplace: ACTIVE,
			notice,
			licences: licences().filter((licence) => licence.status !== 'PENDING'),
			now: NOW,
			locale: 'el'
		});
		expect(box?.line).toBe(
			'Μετά τη λήξη δεν θα εμφανίζεστε στην αναζήτηση και δεν θα δέχεστε νέα ραντεβού. Για ανανέωση, γράψτε μας.'
		);
	});

	it('🔴 U-185.2: ended — the words of `sw.js:917`, from the notice or the summary alone; en', () => {
		const ended = buildDoctorLicenceBox({
			marketplace: { status: 'EXPIRED', endsAt: '2026-10-31T21:59:59.999Z' },
			notice: null,
			licences: [],
			now: NOW,
			locale: 'el'
		});
		expect(ended).toEqual({
			kind: 'ended',
			title: 'Η άδειά σας έληξε στις 31 Οκτωβρίου 2026',
			line: 'Δεν εμφανίζεστε στην αναζήτηση και δεν δέχεστε νέα ραντεβού. Τα ραντεβού που έχουν ήδη κλειστεί μένουν. Για ανανέωση, γράψτε μας.'
		});
		expect(
			buildDoctorLicenceBox({
				marketplace: ACTIVE,
				notice: { kind: 'EXPIRED', endsAt: '2026-10-31T21:59:59.999Z' },
				licences: [],
				now: NOW,
				locale: 'en'
			})?.title
		).toBe('Your licence expired on October 31, 2026');
	});

	it('(negative) no licence, no end the page can read: no box', () => {
		expect(
			buildDoctorLicenceBox({
				marketplace: { status: 'NONE', endsAt: null },
				notice: null,
				licences: [],
				now: NOW,
				locale: 'el'
			})
		).toBeNull();
		expect(
			buildDoctorLicenceBox({
				marketplace: { status: 'ACTIVE', endsAt: 'never' },
				notice: null,
				licences: [],
				now: NOW,
				locale: 'el'
			})
		).toBeNull();
	});
});

describe('buildDoctorLicenceRows (D-W53-108.3, U-240.2)', () => {
	it('each licence: its kind, «{έναρξη} – {λήξη}» on the platform’s calendar and «Ενεργή / Έληξε / Σε έλεγχο / Ανακλήθηκε»', () => {
		expect(
			buildDoctorLicenceRows(licences(), 'el').map(({ kind, range, pill }) => [kind, range, pill])
		).toEqual([
			[
				'Προφίλ στην αναζήτηση και online ραντεβού',
				'1 Ιανουαρίου 2027 – 31 Δεκεμβρίου 2027',
				{ tone: 'warning', label: 'Σε έλεγχο' }
			],
			[
				'Προφίλ στην αναζήτηση και online ραντεβού',
				'1 Ιανουαρίου 2026 – 31 Δεκεμβρίου 2026',
				{ tone: 'success', label: 'Ενεργή' }
			],
			[
				'Προφίλ στην αναζήτηση και online ραντεβού',
				'1 Ιουλίου 2025 – 31 Δεκεμβρίου 2025',
				{ tone: 'muted', label: 'Έληξε' }
			],
			[
				'Ταμείο και αποδείξεις',
				'2 Μαρτίου 2024 – 28 Φεβρουαρίου 2025',
				{ tone: 'refused', label: 'Ανακλήθηκε' }
			]
		]);
		expect(buildDoctorLicenceRows(licences(), 'en')[0]).toMatchObject({
			kind: 'Profile in search and online booking',
			pill: { label: 'Under review' }
		});
	});
});

describe('buildDoctorServices (D-W53-108.4, U-240.1)', () => {
	const NONE = { status: 'NONE' as const, endsAt: null };
	type Input = Parameters<typeof buildDoctorServices>[0];
	type Wants = 'wantsMarketplace' | 'wantsAppointments';
	const states = (input: Omit<Input, Wants> & Partial<Pick<Input, Wants>>) => {
		const all = { wantsMarketplace: false, wantsAppointments: false, ...input };
		return buildDoctorServices(all).map((row) => [row.title, row.state]);
	};

	it('the three of «Πρόσβαση» by their names: «Ενεργό» with the active licence, «Σε παύση» once it ended; the till without one «Θέλω να ενεργοποιηθεί»', () => {
		expect(
			states({ marketplace: ACTIVE, payments: NONE, wantsPayments: false, locale: 'el' })
		).toEqual([
			['Προφίλ στην αναζήτηση', 'on'],
			['Online ραντεβού', 'on'],
			['Ταμείο και αποδείξεις', 'want']
		]);
		expect(
			states({
				marketplace: { status: 'EXPIRED', endsAt: ACTIVE.endsAt },
				payments: ACTIVE,
				wantsPayments: false,
				locale: 'el'
			})
		).toEqual([
			['Προφίλ στην αναζήτηση', 'off'],
			['Online ραντεβού', 'off'],
			['Ταμείο και αποδείξεις', 'on']
		]);
		expect(
			states({
				marketplace: ACTIVE,
				payments: { status: 'EXPIRED', endsAt: ACTIVE.endsAt },
				wantsPayments: true,
				locale: 'el'
			})[2]
		).toEqual(['Ταμείο και αποδείξεις', 'off']);
	});

	it('🔴 D-W53-108.4: the wish already written (`activationIntent.wantsPayments`) — the team’s line in the button’s place', () => {
		expect(
			states({ marketplace: ACTIVE, payments: NONE, wantsPayments: true, locale: 'el' })[2]
		).toEqual(['Ταμείο και αποδείξεις', 'asked']);
	});

	it('🔴 D-W61-4X (`sw.js:923`): a till-only doctor never held the profile or online booking — «Θέλω να ενεργοποιηθεί», never «Σε παύση»; asked for, the team’s line, the till’s words not theirs', () => {
		expect(
			states({ marketplace: NONE, payments: ACTIVE, wantsPayments: true, locale: 'el' })
		).toEqual([
			['Προφίλ στην αναζήτηση', 'want'],
			['Online ραντεβού', 'want'],
			['Ταμείο και αποδείξεις', 'on']
		]);
		expect(
			states({
				marketplace: NONE,
				payments: ACTIVE,
				wantsMarketplace: true,
				wantsPayments: true,
				locale: 'el'
			}).slice(0, 2)
		).toEqual([
			['Προφίλ στην αναζήτηση', 'asked'],
			['Online ραντεβού', 'want']
		]);
		expect(doctorServiceAskedText('search', 'el')).toBe(
			'Η ομάδα του eDoctor θα επικοινωνήσει μαζί σας.'
		);
		expect(doctorServiceAskedText('payments', 'el')).toBe(
			'Η ομάδα του eDoctor θα επικοινωνήσει μαζί σας για το ταμείο.'
		);
	});
});

describe('the rows of «Στοιχεία» (D-W53-108.5 … 108.7)', () => {
	it('🔴 U-169: the email always the server’s mask · «επαληθευμένο»; one not verified, none at all — the «λείπει» form', () => {
		expect(doctorContactEmailRow(facts().contactEmail, 'el')).toEqual({
			has: 'e***@example.gr · επαληθευμένο',
			missing: null
		});
		expect(
			doctorContactEmailRow({ masked: 'e***@example.gr', verified: false, pending: null }, 'el')
		).toEqual({ has: 'e***@example.gr', missing: 'Δεν έχει επαληθευτεί' });
		expect(doctorContactEmailRow({ masked: null, verified: false, pending: null }, 'el')).toEqual({
			has: null,
			missing: 'Προσθέστε email επικοινωνίας'
		});
	});

	it('the insurance: «Ναι · {εταιρεία} · λήξη {ημερομηνία} · συμβόλαιο PDF», each part only when there; «Όχι»; nothing for no answer', () => {
		expect(doctorInsuranceRow(facts().liability, 'el').has).toBe(
			'Ναι · Interamerican · λήξη 30 Ιουνίου 2027 · συμβόλαιο PDF'
		);
		const bare = { ...facts().liability, company: null, expiresAt: null, contract: null };
		expect(doctorInsuranceRow(bare, 'el').has).toBe('Ναι');
		expect(doctorInsuranceRow({ ...bare, insured: false }, 'el')).toEqual({
			has: 'Όχι',
			missing: null
		});
		expect(doctorInsuranceRow({ ...bare, insured: null }, 'el')).toEqual({
			has: null,
			missing: null
		});
	});

	it('🔴 D-W53-108.7: accepted — «Αποδεχτήκατε την έκδοση 1.0 στις 3 Νοεμβρίου 2026», the text in force', () => {
		expect(doctorTermsRow(facts().terms, 'el')).toEqual({
			has: 'Αποδεχτήκατε την έκδοση 1.0 στις 3 Νοεμβρίου 2026',
			missing: null,
			upcoming: null,
			edition: 'current'
		});
	});

	it('🔴 D-W53-107.4: a newer version announced — its small line without a dot, and the row opens the announced text', () => {
		const terms = {
			...facts().terms,
			upcoming: { version: '1.1', effectiveAt: '2026-12-15T10:00:00.000Z' }
		};
		expect(doctorTermsRow(terms, 'el')).toEqual({
			has: 'Αποδεχτήκατε την έκδοση 1.0 στις 3 Νοεμβρίου 2026',
			missing: null,
			upcoming: 'Νέα έκδοση 1.1, ισχύει από 15 Δεκεμβρίου 2026',
			edition: 'upcoming'
		});
	});

	it('🔴 D-W53-108.7: the version in force not accepted — «Νέα έκδοση 1.1: διαβάστε και αποδεχτείτε» (none before: «Διαβάστε και αποδεχτείτε την έκδοση 1.1»), the text in force', () => {
		const next = { ...facts().terms, version: '1.1', accepted: false };
		expect(doctorTermsRow(next, 'el')).toMatchObject({
			has: null,
			missing: 'Νέα έκδοση 1.1: διαβάστε και αποδεχτείτε',
			edition: 'current'
		});
		expect(doctorTermsRow({ ...next, acceptedVersion: null, acceptedAt: null }, 'el').missing).toBe(
			'Διαβάστε και αποδεχτείτε την έκδοση 1.1'
		);
	});

	it('🔴 Ε-Β19-4: «Αποδέχομαι» only for the version in force not accepted, on its own text — never an announced or another one', () => {
		const next = { ...facts().terms, version: '1.1', accepted: false };
		expect(doctorTermsAcceptable(next, '1.1')).toBe(true);
		expect(doctorTermsAcceptable(next, '1.0')).toBe(false);
		expect(doctorTermsAcceptable(next, null)).toBe(false);
		expect(doctorTermsAcceptable(facts().terms, '1.0')).toBe(false);
		expect(doctorTermsAcceptable({ ...next, version: null }, null)).toBe(false);
	});
});

describe('the insurance’s end (D-W53-108.6 / 108.9, `DoctorLiabilityPolicy.expiryProblemOf`)', () => {
	it('today and up to ten years on are fine; a day before today «past», after ten years «too-far» — on the platform’s calendar', () => {
		expect(doctorInsuranceExpiryProblem('2026-11-14', NOW)).toBeNull();
		expect(doctorInsuranceExpiryProblem('2036-11-14', NOW)).toBeNull();
		expect(doctorInsuranceExpiryProblem('2026-11-13', NOW)).toBe('past');
		expect(doctorInsuranceExpiryProblem('2024-01-01', NOW)).toBe('past');
		expect(doctorInsuranceExpiryProblem('2036-11-15', NOW)).toBe('too-far');
		// 23:30 UTC on 13/11 is already the 14th in Athens: the 13th is the past there.
		expect(doctorInsuranceExpiryProblem('2026-11-13', Date.parse('2026-11-13T23:30:00.000Z'))).toBe(
			'past'
		);
		expect(doctorInsuranceExpiryProblem('', NOW)).toBeNull();
		expect(doctorInsuranceExpiryProblem('30/06/2027', NOW)).toBeNull();
	});
});

describe('the contract (D-W53-108.6, U-240.3 · U-65.6)', () => {
	it('🔴 U-65.6: only a PDF the browser names, of at most 10 MB, and only bytes that begin as a PDF', () => {
		expect(checkDoctorContractFile({ type: 'application/pdf', size: 245_760 })).toBeNull();
		expect(checkDoctorContractFile({ type: 'APPLICATION/PDF', size: 10 * 1024 * 1024 })).toBeNull();
		expect(checkDoctorContractFile({ type: 'image/png', size: 10 })).toBe('type');
		expect(checkDoctorContractFile({ type: '', size: 10 })).toBe('type');
		expect(checkDoctorContractFile({ type: 'application/pdf', size: 10 * 1024 * 1024 + 1 })).toBe(
			'size'
		);
		expect(checkDoctorContractFile({ type: 'application/pdf', size: 0 })).toBe('size');
		expect(isDoctorContractData('data:application/pdf;base64,JVBERi0xLjcK')).toBe(true);
		expect(isDoctorContractData('data:application/pdf;base64,PHNjcmlwdD4=')).toBe(false);
		expect(isDoctorContractData('data:text/html;base64,JVBERi0xLjcK')).toBe(false);
	});

	it('the name it is shown under: the file’s own, no folder, ending in `.pdf`, at most 120', () => {
		expect(doctorContractFileName('Συμβόλαιο 2027.pdf')).toBe('Συμβόλαιο 2027.pdf');
		expect(doctorContractFileName('C:\\\\docs\\\\policy.PDF')).toBe('policy.pdf');
		expect(doctorContractFileName('../../etc/passwd')).toBe('passwd.pdf');
		expect(doctorContractFileName('   ')).toBe('contract.pdf');
		const long = doctorContractFileName(`${'α'.repeat(200)}.pdf`);
		expect(Array.from(long)).toHaveLength(120);
		expect(long.endsWith('.pdf')).toBe(true);
	});

	it('its card line: «240 KB · ανέβηκε στις 3 Νοεμβρίου 2026», and « από την ομάδα του eDoctor» when the team uploaded it', () => {
		const contract = facts().liability.contract;
		if (!contract) throw new Error('the sample has a contract');
		expect(doctorContractLine(contract, 'el')).toBe('240 KB · ανέβηκε στις 3 Νοεμβρίου 2026');
		expect(doctorContractLine({ ...contract, uploadedBy: 'TEAM' }, 'el')).toBe(
			'240 KB · ανέβηκε στις 3 Νοεμβρίου 2026 από την ομάδα του eDoctor'
		);
		expect(doctorFileSize(1_258_291, 'el')).toBe('1,2 MB');
		expect(doctorFileSize(1_258_291, 'en')).toBe('1.2 MB');
		expect(doctorFileSize(100, 'el')).toBe('1 KB');
	});

	it('«Τα στοιχεία της ασφάλισης τα ενημέρωσε η ομάδα του eDoctor στις …» only when the team wrote them last', () => {
		const liability = {
			...facts().liability,
			updatedBy: 'TEAM' as const,
			updatedAt: '2026-11-10T09:00:00.000Z'
		};
		expect(doctorLiabilityTeamLine(liability, 'el')).toBe(
			'Τα στοιχεία της ασφάλισης τα ενημέρωσε η ομάδα του eDoctor στις 10 Νοεμβρίου 2026.'
		);
		expect(doctorLiabilityTeamLine(facts().liability, 'el')).toBeNull();
		expect(doctorLiabilityTeamLine({ ...liability, updatedAt: null }, 'el')).toBeNull();
	});
});

describe('the contact email (D-W53-108.5, U-169)', () => {
	it('an address to send to and the six digits of a code — nothing else', () => {
		expect(isDoctorContactEmail(' new@example.gr ')).toBe(true);
		for (const value of [
			'new@example',
			'new example@x.gr',
			'@x.gr',
			`${'a'.repeat(250)}@x.gr`,
			''
		]) {
			expect(isDoctorContactEmail(value), value).toBe(false);
		}
		expect(isDoctorContactCode('246810')).toBe(true);
		for (const value of ['24681', '2468100', 'abcdef', '24 810'])
			expect(isDoctorContactCode(value)).toBe(false);
	});

	it('🔴 U-169: the code’s line names only the server’s masks — «Μέχρι τότε…» only while a verified address keeps the emails', () => {
		const pending = { masked: 'n***@example.gr', expiresAt: '2026-11-14T10:50:00.000Z' };
		expect(
			doctorContactCodeLead({ masked: 'e***@example.gr', verified: true, pending }, 'el')
		).toBe(
			'Στείλαμε κωδικό στο n***@example.gr. Γράψτε τον εδώ. Μέχρι τότε, τα email πάνε στο e***@example.gr.'
		);
		expect(
			doctorContactCodeLead({ masked: 'n***@example.gr', verified: false, pending: null }, 'el')
		).toBe('Στείλαμε κωδικό στο n***@example.gr. Γράψτε τον εδώ.');
		expect(
			doctorContactCodeLead({ masked: null, verified: false, pending: null }, 'el')
		).toBeNull();
	});

	it('a refusal in the sign-up’s words — the bound of the code’s sends its own, any other the shared ones', () => {
		expect(doctorAccountFailureText('invalid-code', 'el')).toBe(
			'Ο κωδικός δεν είναι σωστός. Δοκιμάστε ξανά.'
		);
		expect(doctorAccountFailureText('stale-code', 'el')).toBe(
			'Ο κωδικός έληξε. Ζητήστε νέο κωδικό.'
		);
		expect(doctorAccountFailureText('rate-limited', 'el', 'email')).toBe(
			'Περιμένετε λίγο πριν ζητήσετε νέο κωδικό.'
		);
		expect(doctorAccountFailureText('rate-limited', 'el')).toBe(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		expect(doctorAccountFailureText('expires-past', 'el')).toBe(
			'Η λήξη δεν μπορεί να είναι στο παρελθόν.'
		);
		expect(doctorAccountFailureText('expires-too-far', 'el')).toBe(
			'Η λήξη δεν μπορεί να απέχει πάνω από 10 χρόνια.'
		);
		expect(doctorAccountFailureText('contract', 'el')).toBe('Μόνο PDF, έως 10 MB.');
	});
});
