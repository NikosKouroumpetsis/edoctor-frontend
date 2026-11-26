import { createMutation, useQueryClient } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import { readAsDataUri } from '$shared/lib/image';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	readDoctorAccountFailure,
	removeDoctorLiabilityContract,
	replaceDoctorLiabilityContract,
	saveDoctorLiability,
	type DoctorAccountFacts,
	type DoctorLiabilityContractUpload,
	type DoctorLiabilityInput
} from '$modules/doctor-dashboard/api/account';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	checkDoctorContractFile,
	doctorAccountDayOf,
	doctorAccountFailureText,
	doctorContractFileName,
	doctorInsuranceExpiryProblem,
	isDoctorContractData,
	type DoctorInsuranceExpiryProblem
} from '$modules/doctor-dashboard/lib/account';

/** What «Αποθήκευση» does to the contract: keeps it, removes it, or puts a picked PDF in its place. */
export type DoctorContractChange =
	| { kind: 'keep' }
	| { kind: 'remove' }
	| { kind: 'replace'; upload: DoctorLiabilityContractUpload; sizeInBytes: number };

/** «Αποθήκευση»'s writes, in their order: the insurance only if it changed, then the contract only if it changed. */
type DoctorInsuranceSave = {
	liability: DoctorLiabilityInput | null;
	contract: DoctorContractChange;
};

/**
 * Wave 5.3 · screen 94 «Ασφάλιση αστικής ευθύνης» (U-240.1 / 240.3, D-W53-108.6; `w53-b9` §Β.5): the page's own choices
 * until «Αποθήκευση» (nothing copied of the server's: `null` is «as it keeps it»), what is wrong with them, and the save.
 * - The end: not before today, not past ten years from it (the server's rule, its 422s in the same words).
 * - The contract: a picked file only a PDF of at most 10 MB, read on this device and checked to begin as a PDF before it is
 *   kept for the save; «Αφαίρεση» only marks it; «Όχι» leaves it (the server clears it with the answer).
 * - «Αποθήκευση»: first `POST onboarding/liability` when the answer, the company or the end changed, then `PUT` or `DELETE`
 *   of the contract when it changed — so its 409 («Ναι» first) never reaches the doctor. Done ⇒ «Αποθηκεύτηκε.» and the hub.
 */
export function useDoctorInsurance(options: {
	locale: () => SupportedLocale;
	account: () => DoctorAccountFacts | undefined;
	onDone: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });

	let insuredPicked = $state<boolean | null>(null);
	let companyTyped = $state<string | null>(null);
	let endPicked = $state<string | null>(null);
	let contract = $state<DoctorContractChange>({ kind: 'keep' });
	let picked = $state<{ name: string; sizeInBytes: number } | null>(null);
	let fileIssue = $state(false);
	let reading = $state(false);
	let serverEnd = $state<DoctorInsuranceExpiryProblem | null>(null);
	let failure = $state<string | null>(null);

	const saved = $derived(options.account()?.liability);
	const savedEnd = $derived(saved?.expiresAt ? (doctorAccountDayOf(saved.expiresAt) ?? '') : '');
	const insured = $derived(insuredPicked ?? saved?.insured ?? null);
	const company = $derived(companyTyped ?? saved?.company ?? '');
	const end = $derived(endPicked ?? savedEnd);
	const now = $derived(saved ? readServerNow() : 0);
	const endProblem = $derived(
		insured === true && end ? (doctorInsuranceExpiryProblem(end, now) ?? serverEnd) : null
	);
	const liabilityChanged = $derived(
		insured !== null &&
			(insured !== (saved?.insured ?? null) ||
				(insured === true && (company.trim() !== (saved?.company ?? '') || end !== savedEnd)))
	);
	const contractChanged = $derived(insured === true && contract.kind !== 'keep');
	const changed = $derived(liabilityChanged || contractChanged);

	// Which write of a save is out: a refusal is read as that write's (a 422 of the contract is the file's, U-65.6).
	let writing: 'liability' | 'contract' = 'liability';

	async function perform(save: DoctorInsuranceSave): Promise<void> {
		writing = 'liability';
		if (save.liability) await saveDoctorLiability(save.liability);
		writing = 'contract';
		if (save.contract.kind === 'replace') {
			const answer = await replaceDoctorLiabilityContract(save.contract.upload);
			if (answer) client.setQueryData(doctorDashboardQueryKeys.accountView(), answer);
		} else if (save.contract.kind === 'remove') {
			const answer = await removeDoctorLiabilityContract();
			if (answer) client.setQueryData(doctorDashboardQueryKeys.accountView(), answer);
		}
	}

	const writer = createMutation<void, unknown, DoctorInsuranceSave>(() => ({
		networkMode: 'always' as const,
		mutationFn: (save) => perform(save)
	}));

	return {
		/** «Ναι» / «Όχι» as the page holds it (`null` no answer yet). */
		get insured() {
			return insured;
		},
		get company() {
			return company;
		},
		/** The end as `YYYY-MM-DD`, `''` none. */
		get end() {
			return end;
		},
		get endProblem() {
			return endProblem;
		},
		/** The contract as it will stand after «Αποθήκευση»: the server's, a picked one, or none. */
		get contract() {
			return contract;
		},
		get saved() {
			return saved;
		},
		/** The picked file's name and weight, while one waits for «Αποθήκευση». */
		get picked() {
			return picked;
		},
		/** The last file picked was refused here (not a PDF, past 10 MB) or by the server: the help says so. */
		get fileIssue() {
			return fileIssue;
		},
		get reading() {
			return reading;
		},
		get saving() {
			return writer.isPending;
		},
		get changed() {
			return changed;
		},
		get failure() {
			return failure;
		},
		answer(next: boolean) {
			insuredPicked = next;
			failure = null;
		},
		type(next: string) {
			companyTyped = next;
			failure = null;
		},
		pickEnd(next: string) {
			endPicked = next;
			serverEnd = null;
			failure = null;
		},
		/** 🔴 U-65.6: a picked file — its type and weight first, then its bytes; a refusal keeps what was there. */
		async pick(file: File) {
			failure = null;
			if (checkDoctorContractFile(file)) {
				fileIssue = true;
				return;
			}
			reading = true;
			try {
				const data = await readAsDataUri(file);
				if (!isDoctorContractData(data)) {
					fileIssue = true;
					return;
				}
				fileIssue = false;
				picked = { name: doctorContractFileName(file.name), sizeInBytes: file.size };
				contract = {
					kind: 'replace',
					upload: { file: data, fileName: picked.name },
					sizeInBytes: file.size
				};
			} catch {
				fileIssue = true;
			} finally {
				reading = false;
			}
		},
		/** «Αφαίρεση»: the contract goes with «Αποθήκευση» (a picked one goes at once). */
		remove() {
			picked = null;
			fileIssue = false;
			contract = saved?.contract ? { kind: 'remove' } : { kind: 'keep' };
		},
		/** «Αποθήκευση»: only what changed, in its order; nothing while the end is wrong. */
		async save() {
			if (writer.isPending || !changed || endProblem || insured === null) return;
			failure = null;
			const save: DoctorInsuranceSave = {
				liability: liabilityChanged ? { insured, company, expiresOn: insured ? end : '' } : null,
				contract: insured ? contract : { kind: 'keep' }
			};
			try {
				await writer.mutateAsync(save);
			} catch (error) {
				const reason = readDoctorAccountFailure(error, writing);
				// What the server kept may be part of the save (the insurance, then not the contract): read it again.
				void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.account() });
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				if (reason === 'expires-past' || reason === 'expires-too-far') {
					serverEnd = reason === 'expires-past' ? 'past' : 'too-far';
					return;
				}
				if (reason === 'contract') {
					fileIssue = true;
					return;
				}
				failure = doctorAccountFailureText(reason, options.locale());
				return;
			}
			insuredPicked = null;
			companyTyped = null;
			endPicked = null;
			contract = { kind: 'keep' };
			picked = null;
			await client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.account() });
			toasts?.show({ message: m.doctor_photos_saved({}, messages()) });
			options.onDone();
		}
	};
}

export type DoctorInsurance = ReturnType<typeof useDoctorInsurance>;
