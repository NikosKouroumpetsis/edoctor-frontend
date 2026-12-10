/**
 * 🔴 D-W62-5B (73's way, D-W51-76 · U-198.2): what a page of change of a business saved, for the card it goes back to —
 * «Αποθηκεύτηκε.» there once (never in the address, never in storage); another card opened forgets it. Created by the
 * screen, which keeps it while «Πελατολόγιο» stays open.
 */
export class TillCustomerMemory {
	#saved = $state<string | null>(null);

	/** A page of change of `traderId` saved. */
	save(traderId: string) {
		this.#saved = traderId;
	}

	/** Whether the card of `traderId` says «Αποθηκεύτηκε.». */
	savedOf(traderId: string): boolean {
		return this.#saved === traderId;
	}

	/** Forgets what was saved for any card but `traderId` (`null`: every one). */
	keepOnly(traderId: string | null) {
		if (this.#saved !== null && this.#saved !== traderId) this.#saved = null;
	}
}
